import { coveragePins } from '../evidence/coverage/pins.ts';
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { allocate, trackDirectory } from '../../../../scripts/scratch.ts';
import {
  Revisions,
  selected,
  sha,
  Selection,
  type Scenario,
} from '../contracts/records.ts';
import { pins } from '../evidence/profile.ts';
import { inputs, verifyFiles } from './files.ts';

export function childEnv() {
  return Object.fromEntries(
    Object.entries(process.env).filter(([name]) =>
      /^(path|systemroot|temp|tmp|windir|pathext)$/i.test(name),
    ),
  );
}

export function git(cwd: string, ...args: string[]) {
  return execFileSync(
    'git',
    [
      '--no-lazy-fetch',
      '--no-replace-objects',
      '-c',
      'core.autocrlf=false',
      '-c',
      'core.hooksPath=' + join(cwd, '.disabled-hooks'),
      '-c',
      'user.name=Local Fixture',
      '-c',
      'user.email=fixture@example.invalid',
      ...args,
    ],
    {
      cwd,
      timeout: 5000,
      stdio: ['ignore', 'pipe', 'pipe'],
      env: {
        ...childEnv(),
        GIT_CONFIG_GLOBAL: join(cwd, '.empty-config'),
        GIT_CONFIG_NOSYSTEM: '1',
        GIT_CEILING_DIRECTORIES: dirname(cwd),
      },
    },
  );
}
export function resolveRefs(
  repo: string,
  base: string,
  head: string,
): Revisions {
  try {
    const resolve = (ref: string) =>
      sha.parse(
        git(repo, 'rev-parse', '--verify', sha.parse(ref) + '^{commit}')
          .toString()
          .trim(),
      );
    const baseTip = resolve(base);
    const tip = resolve(head);
    const mergeBase = git(repo, 'merge-base', '--all', baseTip, tip)
      .toString()
      .trim();
    return Revisions.parse({ baseTip, head: tip, mergeBase });
  } catch {
    throw new Error('MISSING_OR_AMBIGUOUS_REVISION');
  }
}

export function assertClean(repo: string) {
  if (
    git(repo, 'status', '--porcelain=v1', '-z', '--untracked-files=all').length
  )
    throw new Error('DIRTY_FIXTURE');
}

function snapshot(
  repo: string,
  files: Record<string, Buffer>,
  message: string,
) {
  for (const [path, bytes] of Object.entries(files)) {
    const dest = join(repo, path);
    mkdirSync(dirname(dest), { recursive: true });
    writeFileSync(dest, bytes);
  }
  git(repo, 'add', '--', ...Object.keys(files));
  git(repo, 'commit', '-qm', message);
  return sha.parse(git(repo, 'rev-parse', 'HEAD').toString().trim());
}

export function checkDiff(raw: Buffer) {
  // This profile accepts exactly one added case and the one known production edit.
  if (raw.toString() !== 'A\0' + selected + '\0M\0src/pricing.ts\0')
    throw new Error('UNSUPPORTED_DIFF');
}

export async function compare<T>(
  title: Scenario,
  collect: (
    cwd: string,
    revision: 'base' | 'head',
    commit: string,
    attempt: 1 | 2,
  ) => Promise<T>,
  measure?: (repo: string, refs: Revisions) => Promise<void>,
) {
  const gap = !!measure;
  const files = inputs(title, gap);
  const allocation = allocate(gap ? 'probes' : 'comparisons');
  const { root } = allocation;
  const repo = join(root, 'source');
  let verifyChildren = () => allocation.verify();
  try {
    mkdirSync(repo);
    const verifyRepo = trackDirectory(repo);
    verifyChildren = verifyRepo;
    git(repo, 'init', '-q', '--template=', '--object-format=sha1');
    const base = snapshot(repo, files.base, 'Local defective fixture');
    const head = snapshot(
      repo,
      files.head,
      'Local corrected fixture and assertion',
    );
    assertClean(repo);
    const refs = resolveRefs(repo, base, head);
    const diff = git(
      repo,
      'diff',
      '--name-status',
      '--find-renames',
      '-z',
      refs.mergeBase,
      refs.head,
      '--',
    );
    if (gap) {
      if (
        diff.toString() !==
        'A\0' + selected + '\0A\0src/freight.ts\0M\0src/pricing.ts\0'
      )
        throw new Error('UNSUPPORTED_DIFF');
    } else checkDiff(diff);
    const blob = sha.parse(
      git(repo, 'rev-parse', head + ':' + selected)
        .toString()
        .trim(),
    );
    const overlay = git(repo, 'cat-file', 'blob', blob);
    if (!overlay.equals(files.head[selected])) throw new Error('TEST_DRIFT');
    const observations: T[] = [];
    for (const revision of ['base', 'head'] as const)
      for (const attempt of [1, 2] as const) {
        allocation.verify();
        verifyRepo();
        const commit = revision === 'base' ? refs.mergeBase : refs.head;
        const cwd = join(root, revision + '-' + attempt);
        git(repo, 'worktree', 'add', '--quiet', '--detach', cwd, commit);
        const verifyTree = trackDirectory(cwd);
        function verifyIdentity() {
          allocation.verify();
          verifyRepo();
          verifyTree();
        }
        verifyChildren = verifyIdentity;
        function removeTree() {
          verifyIdentity();
          git(repo, 'worktree', 'remove', '--force', cwd);
          if (existsSync(cwd)) throw new Error('WORKTREE_REMAINS');
          verifyChildren = verifyRepo;
        }
        try {
          assertClean(cwd);
          verifyFiles(cwd, files[revision]);
          if (revision === 'base') {
            mkdirSync(join(cwd, 'scenarios'));
            writeFileSync(join(cwd, selected), overlay, { flag: 'wx' });
          }
          const expected = { ...files[revision], [selected]: overlay };
          function inspect() {
            verifyIdentity();
            if (
              git(cwd, 'rev-parse', 'HEAD').toString().trim() !== commit ||
              git(cwd, 'diff', '--name-only', '-z', 'HEAD').length
            )
              throw new Error('REVISION_DRIFT');
            verifyFiles(cwd, expected);
            const untracked = git(cwd, 'ls-files', '--others', '-z')
              .toString()
              .split('\0')
              .filter(Boolean);
            const allowed = new Set(['report.json', 'call.json']);
            if (revision === 'base') allowed.add(selected);
            if (untracked.some((path) => !allowed.has(path)))
              throw new Error('UNEXPECTED_FILE');
          }
          inspect();
          observations.push(await collect(cwd, revision, commit, attempt));
          inspect();
        } finally {
          removeTree();
        }
      }
    if (
      git(repo, 'worktree', 'list', '--porcelain', '-z')
        .toString()
        .split('\0')
        .filter((field) => field.startsWith('worktree ')).length !== 1
    )
      throw new Error('WORKTREE_REMAINS');
    await measure?.(repo, refs);
    assertClean(repo);
    verifyFiles(repo, files.head);
    inputs(title, gap);
    const selection = Selection.parse({
      version: 1,
      path: selected,
      blob,
      testSha256: pins[title],
      production: { base: pins.base, head: gap ? coveragePins.gap : pins.head },
      config: pins.config,
      manifest: pins.manifest,
      lockfile: pins.lockfile,
      verifiedRuns: observations.length,
      overlay: [selected],
    });
    return { refs, selection, observations };
  } finally {
    verifyChildren();
    allocation.cleanup();
  }
}
