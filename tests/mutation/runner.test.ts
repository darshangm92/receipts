import { expect, it, vi, beforeAll, afterEach } from 'vitest';
import {
  writeFileSync,
  existsSync,
  linkSync,
  symlinkSync,
  mkdirSync,
  unlinkSync,
} from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { inputs, regular } from '../../packages/core/src/git/files.ts';
import * as processRunner from '../../packages/core/src/runners/process.ts';
import * as scratch from '../../scripts/scratch.ts';
import {
  budget,
  trial,
  instrument,
} from '../../packages/core/src/evidence/mutation/runner.ts';
import {
  targets,
  verifyEngine,
} from '../../packages/core/src/evidence/mutation/engine.ts';
import {
  inventory,
  freight,
  pricing,
  groups,
} from '../../packages/core/src/evidence/mutation/profile.ts';
import { classify } from '../../packages/core/src/evidence/mutation/contract.ts';
import type { Group } from '../../packages/core/src/evidence/mutation/profile.ts';

const head = inputs('boundary', true).head;
const diff = () =>
  [freight, pricing].map((path, i) => ({
    path,
    previous: null,
    source: regularFromHead(path),
    deleted: i,
    changed: i ? [6, 7, 8, 9, 10] : [1, 2, 3, 4],
  }));
function regularFromHead(path: string) {
  const files: Record<string, Buffer> = head;
  const file = files[path];
  if (!file) throw new Error('MISSING_SOURCE');
  return file.toString();
}
let code: Record<string, Buffer>;
beforeAll(async () => {
  const result = await instrument(head, targets(diff()), budget({}));
  if (typeof result === 'string') throw new Error(result);
  code = result;
}, 35000);
afterEach(() => {
  vi.restoreAllMocks();
});
it('runs real switches twice in fresh workers against both isolated manifests', async () => {
  const b = budget({});
  const real = processRunner.execute;
  const roots = new Set<string>();
  let group: Group = 'selected';
  vi.spyOn(processRunner, 'execute').mockImplementation(
    async (cwd, limits, mode) => {
      expect(dirname(cwd)).toBe(resolve('.receipts/mutations'));
      expect(roots.has(cwd)).toBe(false);
      roots.add(cwd);
      for (const key of ['selected', 'wholesale'] as const)
        expect(existsSync(join(cwd, groups[key].path))).toBe(key === group);
      return real(cwd, limits, mode);
    },
  );
  for (group of ['selected', 'wholesale'] as const) {
    for (const control of ['original', 'dry'] as const) {
      for (const n of [1, 2])
        expect(await trial(head, code, group, control, n, b)).toMatchObject({
          status: 'passed',
          exit: 0,
        });
    }
    const cases: [number, string][] =
      group === 'selected'
        ? [
            [2, 'killed'],
            [6, 'survived'],
            [10, 'no coverage'],
          ]
        : [[6, 'killed']];
    for (const [i, expected] of cases) {
      const target = inventory[i];
      if (!target) throw new Error('NO_MUTANT');
      const attempts = [];
      for (const n of [1, 2])
        attempts.push(await trial(head, code, group, target, n, b));
      expect(classify(attempts).outcome).toBe(expected);
    }
  }
  expect(roots.size).toBe(16);
  for (const root of roots) expect(existsSync(root)).toBe(false);
}, 180000);
it.each([
  'comment',
  'blank',
  'removed',
  'unchanged',
  'renamed',
  'source',
  'file',
  'unsupported',
  'whitespace',
  'test',
  'config',
  'generated',
  'alias',
  'path',
])('rejects changed scope: %s', (fault) => {
  const files = diff(),
    p = files[1];
  if (!p) throw new Error('MISSING');
  switch (fault) {
    case 'comment':
      p.changed = [6];
      break;
    case 'blank':
      p.source += '\n';
      break;
    case 'removed':
      p.deleted = 0;
      break;
    case 'unchanged':
      p.changed.push(11);
      break;
    case 'renamed':
      Object.assign(p, { previous: 'src/old.ts', changed: [] });
      break;
    case 'source':
      p.source = p.source.replace('>= 10', '> 10');
      break;
    case 'file':
      files.shift();
      break;
    case 'unsupported':
      p.source += 'await unknown();';
      break;
    case 'whitespace':
      p.source += ' ';
      break;
    case 'test':
      p.path = groups.selected.path;
      break;
    case 'config':
      p.path = 'vitest.config.mjs';
      break;
    case 'generated':
      p.path = 'dist/pricing.ts';
      break;
    case 'alias':
      p.path = 'src/Pricing.ts';
      break;
    case 'path':
      p.path = '../src/pricing.ts';
      break;
  }
  expect(() => targets(files)).toThrow('MUTATION_SCOPE');
});
it('verifies the two real switched programs against candidate spans and ordered inventory', () => {
  const mutants = inventory.map((m) => ({
    id: m.nativeId,
    fileName: m.path,
    location: {
      start: { line: m.line - 1, column: m.column - 1 },
      end: { line: m.line - 1, column: m.column - 1 + m.before.length },
    },
    mutatorName: m.operator,
    replacement: m.after,
  }));
  const files = Object.entries(code).map(([name, b]) => ({
    name,
    content: b.toString(),
  }));
  expect(verifyEngine({ files, mutants })).toEqual(code);
  const first = mutants[0];
  if (!first) throw new Error('MISSING');
  for (const change of [
    { id: '1' },
    { fileName: '../src/pricing.ts' },
    { mutatorName: 'ArithmeticOperator' },
    { replacement: 'false' },
    { location: { ...first.location, end: first.location.start } },
  ])
    expect(() =>
      verifyEngine({
        files,
        mutants: [{ ...first, ...change }, ...mutants.slice(1)],
      }),
    ).toThrow('MUTATION_INVENTORY');
  expect(() => verifyEngine({ files, mutants: mutants.slice(1) })).toThrow(
    'MUTATION_INVENTORY',
  );
  expect(() =>
    verifyEngine({
      files: files.map((f) => ({ ...f, content: f.content + ' ' })),
      mutants,
    }),
  ).toThrow('MUTATION_CODE');
});
it('rejects extra files, substituted tests, mutated config, engine ranges and generated code before execution', async () => {
  const spy = vi.spyOn(processRunner, 'execute');
  for (const name of [
    '../escape',
    'vitest.config.mjs',
    groups.selected.path,
    pricing,
    'package-lock.json',
  ]) {
    await expect(
      trial(
        { ...head, [name]: Buffer.from('drift') },
        code,
        'selected',
        'original',
        1,
        budget({}),
      ),
    ).rejects.toThrow('MUTATION_SOURCE');
  }
  expect(() => instrument(head, [{ name: '../other' }], budget({}))).toThrow(
    'MUTATION_SCOPE',
  );
  await expect(
    trial(
      head,
      { ...code, [pricing]: Buffer.from('other') },
      'selected',
      'dry',
      1,
      budget({}),
    ),
  ).rejects.toThrow('MUTATION_CODE');
  expect(spy).not.toHaveBeenCalled();
});
it('enforces budget, timeout and live cancellation and cleans each owned allocation', async () => {
  const real = processRunner.execute,
    roots: string[] = [];
  const spy = vi
    .spyOn(processRunner, 'execute')
    .mockImplementation((cwd, limits, mode) => {
      roots.push(cwd);
      return real(cwd, limits, mode);
    });
  for (const n of [-1, 300001, 0.1])
    expect(() => budget({}, n)).toThrow('INVALID_TIMEOUT');
  expect(() => budget({ timeoutMs: 30001 })).toThrow('INVALID_TIMEOUT');
  const run = (b: ReturnType<typeof budget>) =>
    trial(head, code, 'selected', 'dry', 1, b);
  expect(await run(budget({}, 0))).toMatchObject({ failure: 'budget' });
  expect(spy).not.toHaveBeenCalled();
  expect(await run(budget({ timeoutMs: 1 }))).toMatchObject({
    failure: 'timeout',
  });
  const c = new AbortController();
  const task = run(budget({ signal: c.signal }));
  setTimeout(() => c.abort(), 60);
  expect(await task).toMatchObject({ failure: 'cancelled' });
  expect(await run(budget({ signal: c.signal }))).toMatchObject({
    failure: 'cancelled',
  });
  expect(roots.length).toBe(2);
  for (const path of roots) expect(existsSync(path)).toBe(false);
});
it.each([
  'missing',
  'malformed',
  'crash',
  'compile',
  'import',
  'unrelated',
  'skip',
  'other test',
  'duplicate',
  'hard link',
  'oversized',
  'drift',
  'missing call',
  'traversal',
  'wrong version',
])('withholds synthetic %s failures', async (fault) => {
  let root = '';
  vi.spyOn(processRunner, 'execute').mockImplementation(async (cwd) => {
    root = cwd;
    const file = join(cwd, 'report.json');
    if (fault === 'missing') return 0;
    if (fault === 'crash') throw new Error('RUNNER_CRASH');
    if (fault === 'drift') writeFileSync(join(cwd, 'mutate.mjs'), 'changed');
    if (fault === 'hard link') {
      linkSync(join(cwd, 'plan.json'), file);
      return 0;
    }
    if (fault === 'oversized') {
      writeFileSync(file, ' '.repeat(1048577));
      return 0;
    }
    const row = {
      title: fault === 'other test' ? 'unrelated' : 'boundary',
      path: fault === 'traversal' ? '../test.ts' : groups.selected.path,
      status: fault === 'skip' ? 'skipped' : 'passed',
      duration: 1,
      errors: fault === 'unrelated' ? [{ name: 'Error' }] : [],
    };
    const report = {
      version: fault === 'wrong version' ? 2 : 1,
      reason: 'passed',
      modules: 1,
      errors: ['import', 'compile'].includes(fault) ? 1 : 0,
      results: fault === 'duplicate' ? [row, row] : [row],
    };
    writeFileSync(file, fault === 'malformed' ? '{' : JSON.stringify(report));
    return 0;
  });
  const task = trial(head, code, 'selected', 'dry', 1, budget({}));
  if (['oversized', 'hard link', 'drift'].includes(fault))
    await expect(task).rejects.toThrow(
      fault === 'drift' ? 'WORKTREE_DRIFT' : 'INVALID_FILE',
    );
  else
    expect(await task).toMatchObject({
      failure: ['missing', 'missing call'].includes(fault)
        ? 'missing report'
        : fault === 'crash'
          ? 'runner failure'
          : ['traversal', 'other test'].includes(fault)
            ? 'inconsistent observation'
            : 'invalid report',
    });
  expect(root).not.toBe('');
  expect(existsSync(root)).toBe(false);
});
it('rejects link escapes and propagates cleanup failures while preserving a sibling', async () => {
  const sibling = scratch.allocate('probes');
  try {
    const target = join(sibling.root, 'parent'),
      alias = join(sibling.root, 'alias');
    mkdirSync(target);
    writeFileSync(join(target, 'report.json'), 'ok');
    symlinkSync(target, alias, 'junction');
    try {
      expect(() => regular(sibling.root, 'alias/report.json')).toThrow(
        'UNSAFE_LINK',
      );
    } finally {
      unlinkSync(alias);
    }
    const allocate = scratch.allocate;
    vi.spyOn(scratch, 'allocate').mockImplementation((area) => {
      const a = allocate(area);
      return {
        ...a,
        cleanup() {
          a.cleanup();
          throw new Error('CLEANUP_FAILURE');
        },
      };
    });
    vi.spyOn(processRunner, 'execute').mockResolvedValue(1);
    await expect(
      trial(head, code, 'selected', 'dry', 1, budget({})),
    ).rejects.toThrow('CLEANUP_FAILURE');
    expect(regular(target, 'report.json').toString()).toBe('ok');
  } finally {
    sibling.cleanup();
  }
});
