import { spawnSync } from 'node:child_process';
import {
  existsSync,
  readFileSync,
  readdirSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { join, resolve } from 'node:path';
import { expect, it } from 'vitest';
import { allocate } from '../../scripts/scratch.ts';
import { evaluate } from '../../packages/core/src/evaluate.ts';
import { parseReceipt } from '../../packages/core/src/contracts/receipt.ts';
import {
  assertClean,
  checkDiff,
  compare,
  git,
  resolveRefs,
} from '../../packages/core/src/git/repository.ts';
import { digest, regular } from '../../packages/core/src/git/files.ts';
import { selected } from '../../packages/core/src/contracts/records.ts';

const runs = resolve('.receipts/comparisons');
const list = () => (existsSync(runs) ? readdirSync(runs).sort() : []);
const request = { version: 1, scenario: 'boundary' };
for (const [scenario, verdict, actual] of [
  ['boundary', 'Proven', [100000, 100000, 90000, 90000]],
  ['already-green', 'Contradicted', [99000, 99000, 99000, 99000]],
] as const) {
  it(
    'executes ' + scenario + ' twice per side from pinned blobs',
    async () => {
      const before = list();
      const r = parseReceipt(
        JSON.stringify(await evaluate({ ...request, scenario })),
      );
      expect(list()).toEqual(before);
      expect(r.observations.map((o) => o.actual)).toEqual(actual);
      expect(r.decisions[0].verdict).toBe(verdict);
      expect(r.selection.overlay).toEqual([selected]);
      const cpq = 'fixtures/mini-cpq/';
      for (const [path, hash] of [
        [cpq + 'scenarios/' + scenario + '.ts', r.selection.testSha256],
        [cpq + 'scenarios/base/pricing.ts', r.selection.production.base],
        [cpq + 'src/pricing.ts', r.selection.production.head],
        [cpq + 'scenarios/harness.mjs', r.selection.config],
        [cpq + 'package.json', r.selection.manifest],
        ['evidence/p3/fixture-lock.json.txt', r.selection.lockfile],
      ] as const)
        expect(digest(readFileSync(path))).toBe(hash);
    },
    150000,
  );
}

it('keeps a dirty origin intact and rejects missing revisions and unsafe refs', () => {
  const p = allocate('probes');
  try {
    git(p.root, 'init', '-q', '--template=');
    writeFileSync(join(p.root, 'keep'), 'mine');
    expect(() => assertClean(p.root)).toThrow('DIRTY_FIXTURE');
    for (const ref of ['--help', 'f'.repeat(40)])
      expect(() => resolveRefs(p.root, ref, ref)).toThrow(
        'MISSING_OR_AMBIGUOUS_REVISION',
      );
    expect(readFileSync(join(p.root, 'keep'), 'utf8')).toBe('mine');
  } finally {
    p.cleanup();
  }
});
it('rejects path escapes, links, renames and extra changes', () => {
  const p = allocate('probes');
  try {
    for (const path of [
      '../test',
      '/absolute',
      'C:/outside',
      'scenarios\\escape',
      'x\0y',
    ])
      expect(() => regular(p.root, path)).toThrow('UNSAFE_PATH');
    symlinkSync(resolve('fixtures'), join(p.root, 'linked'), 'junction');
    expect(() => regular(p.root, 'linked/mini-cpq/package.json')).toThrow(
      'UNSAFE_LINK',
    );
    for (const diff of [
      'R100\0old\0new\0',
      'A\0../test\0',
      'A\0' + selected + '\0M\0src/pricing.ts\0M\0package.json\0',
    ])
      expect(() => checkDiff(Buffer.from(diff))).toThrow('UNSUPPORTED_DIFF');
  } finally {
    p.cleanup();
  }
});
it.each([
  'vitest.config.mjs',
  'package-lock.json',
  'src/pricing.ts',
  selected,
  'src/helper.ts',
])(
  'rejects drift in %s and removes only this comparison',
  async (path) => {
    const sibling = allocate('comparisons');
    const before = list();
    try {
      await expect(
        compare('boundary', async (cwd) => {
          expect(git(cwd, 'branch', '--show-current').length).toBe(0);
          writeFileSync(join(cwd, path), 'changed');
        }),
      ).rejects.toThrow(
        path === 'src/helper.ts'
          ? 'UNEXPECTED_FILE'
          : /REVISION_DRIFT|WORKTREE_DRIFT/,
      );
      expect(list()).toEqual(before);
    } finally {
      sibling.cleanup();
    }
  },
  25000,
);
it.each(['TIMEOUT', 'CANCELLED'])(
  'cleans the active worktree on %s',
  async (code) => {
    const before = list();
    const controller = new AbortController();
    const pending = evaluate(
      request,
      code === 'TIMEOUT' ? { timeoutMs: 30 } : { signal: controller.signal },
    );
    // Git preparation is synchronous. The outstanding promise is waiting on Vitest.
    const timer = setTimeout(() => controller.abort(), 100);
    try {
      await expect(pending).rejects.toThrow(code);
    } finally {
      clearTimeout(timer);
    }
    expect(list()).toEqual(before);
  },
  30000,
);
it('keeps CLI imports silent', () => {
  const child = spawnSync(
    process.execPath,
    [
      '--input-type=module',
      '-e',
      "import './packages/cli/src/main.ts'",
      '--',
      'bogus',
    ],
    { encoding: 'utf8', timeout: 5000 },
  );
  expect([child.status, child.stdout, child.stderr]).toEqual([0, '', '']);
});
it('rejects CLI traversal without echoing input or allocating', () => {
  const before = list();
  const child = spawnSync(
    process.execPath,
    ['packages/cli/src/main.ts', '../@private'],
    { encoding: 'utf8', timeout: 5000 },
  );
  expect(child.status).toBe(1);
  expect(child.stdout).toBe('');
  expect(child.stderr.trim()).toBe(
    'Receipt unavailable (INVALID_INPUT_OR_EXECUTION).',
  );
  expect(list()).toEqual(before);
});
