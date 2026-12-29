import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  renameSync,
  writeFileSync,
} from 'node:fs';
import { resolve, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { it, expect, vi } from 'vitest';
import * as runner from '../../packages/core/src/runners/process.ts';
import { allocate } from '../../scripts/scratch.ts';
import { coverageGap } from '../../packages/core/src/evaluate.ts';
import {
  parseReceipt,
  Receipt,
  coverageSchema,
} from '../../packages/core/src/contracts/receipt.ts';
import { git, resolveRefs } from '../../packages/core/src/git/repository.ts';
import {
  changes,
  type Change,
} from '../../packages/core/src/evidence/coverage/diff.ts';
import { measure } from '../../packages/core/src/evidence/coverage/map.ts';
import {
  Measurement,
  score,
} from '../../packages/core/src/evidence/coverage/contract.ts';
import {
  checkGroup,
  runGroup,
} from '../../packages/core/src/evidence/coverage/run.ts';
import { markdown } from '../../packages/core/src/render/markdown.ts';

const root = resolve('.');
const path = resolve('src/price.ts');
const url = pathToFileURL(path).href;
const source = '// tier\n\nquote();\nship();\n';
const edit: Change = {
  path: 'src/price.ts',
  source,
  changed: [1, 2, 3, 4],
  deleted: 1,
  previous: null,
};
const span = (line: number) => ({
  start: { line, column: 0 },
  end: { line, column: null },
});
const row = {
  path,
  statementMap: { 0: span(3), 1: span(4) },
  s: { 0: 2, 1: 0 },
  branchMap: {},
  b: {},
  fnMap: {},
  f: {},
  meta: {
    lastBranch: 0,
    lastFunction: 0,
    lastStatement: 2,
    seen: {},
    fnNames: {},
  },
};
// Hand-written v3 map. Generated lines 1 and 2 point to TS lines 3 and 4.
const map = {
  version: 3,
  sources: [url],
  names: [],
  sourcesContent: [source],
  mappings: 'AAEA;AACA',
};
const capture = { url, map, code: 'quote();\nship();' };
function fixture(report: unknown = row, transform: unknown = capture) {
  return measure(
    root,
    [edit],
    { [path]: report },
    transform ? [transform] : [],
  );
}
it.each([
  [1, 1, 2, '100%'],
  [2, 0, 1, '50%'],
  [0, 0, 0, '0%'],
] as const)(
  'counts unique lines for counters %i and %i',
  (a, b, hits, label) => {
    const m = fixture({ ...row, s: { 0: a, 1: b } });
    expect(m).toMatchObject({
      status: 'complete',
      hits,
      eligible: 2,
      excluded: 2,
      deleted: 1,
      unknown: 0,
    });
    expect(score(m)).toBe(label);
    expect(m.files[0]?.lines.map((l) => l.state)).toEqual([
      'excluded',
      'excluded',
      a ? 'hit' : 'miss',
      b ? 'hit' : 'miss',
    ]);
  },
);
it('excludes blank lines and comments even without a report', () => {
  const m = measure(root, [{ ...edit, changed: [1, 2] }], {}, []);
  expect(m).toMatchObject({
    eligible: 0,
    excluded: 2,
    status: 'not applicable',
  });
  expect(score(m)).toBe('N/A');
});
it.each([
  ['missing map', null],
  ['invalid map', { ...capture, map: { ...map, version: 4 } }],
  ['invalid map', { ...capture, map: { ...map, sourcesContent: ['wrong'] } }],
  ['invalid map', { ...capture, map: { ...map, sources: ['file:///other'] } }],
  ['invalid map', { ...capture, map: { ...map, mappings: '!!!' } }],
  ['invalid map', { ...capture, map: { ...map, mappings: 'AAAAA' } }],
  ['invalid map', { ...capture, map: { ...map, mappings: 'AAEA;AAWA' } }],
] as const)('withholds a score on %s', (mapping, data) => {
  const m = fixture(row, data);
  expect(m.files[0]?.mapping).toBe(mapping);
  expect(m).toMatchObject({ status: 'partial', eligible: 0, unknown: 2 });
  expect(score(m)).toBe('partial');
});
it('keeps known and unknown distinct even when every known line ran', () => {
  for (const m of [
    fixture(row, { ...capture, map: { ...map, mappings: 'AAEA' } }),
    fixture({
      ...row,
      s: { 0: 1 },
      statementMap: { 0: span(3) },
      meta: { ...row.meta, lastStatement: 1 },
    }),
  ]) {
    expect(m).toMatchObject({
      status: 'partial',
      hits: 1,
      eligible: 1,
      unknown: 1,
    });
    expect(score(m)).toBe('partial');
    expect(Measurement.safeParse({ ...m, status: 'complete' }).success).toBe(
      false,
    );
  }
  expect(measure(root, [edit], {}, [])).toMatchObject({
    status: 'partial',
    unknown: 2,
  });
});
it.each([
  { ...row, path: '../bad.ts' },
  { ...row, s: { 0: -1, 1: 0 } },
  { ...row, s: { 0: 1 } },
  { ...row, s: { 0: 0, 2: 1 } },
  { ...row, s: { 0: 1, 1: NaN } },
  { ...row, statementMap: { 0: span(33), 1: span(4) } },
  { ...row, meta: { ...row.meta, lastStatement: 3 } },
  { ...row, unexpected: true },
])('rejects malformed coverage %#', (bad) =>
  expect(() => fixture(bad)).toThrow(),
);
it('rejects duplicate maps, links outside the diff and inflated totals', () => {
  expect(() => measure(root, [edit], {}, [capture, capture])).toThrow(
    'INVALID_MAP_PATH',
  );
  expect(() =>
    fixture(row, { ...capture, url: pathToFileURL(resolve('../escape')).href }),
  ).toThrow('INVALID_MAP_PATH');
  const m = fixture();
  expect(Measurement.safeParse({ ...m, hits: 2 }).success).toBe(false);
  expect(
    Measurement.safeParse({ ...m, files: [...m.files, ...m.files] }).success,
  ).toBe(false);
  expect(() =>
    measure(root, [{ ...edit, path: 'src/../escape.ts' }], {}, []),
  ).toThrow();
});
it('reads immutable blobs, excludes unchanged rename content and counts all deletions', () => {
  const a = allocate('probes');
  const repo = a.root;
  const write = (p: string, text: string) =>
    writeFileSync(join(repo, 'src', p), text);
  function commit() {
    git(repo, 'add', '--', 'src');
    git(repo, 'commit', '-qm', 'control');
    return git(repo, 'rev-parse', 'HEAD').toString().trim();
  }
  try {
    git(repo, 'init', '-q', '--template=', '--object-format=sha1');
    mkdirSync(join(repo, 'src'));
    write('old.ts', source);
    write('gone.ts', 'one();\ntwo();');
    write(
      'from.ts',
      '// first line to retain\n// second line to retain\nold();\n',
    );
    const base = commit();
    renameSync(join(repo, 'src/old.ts'), join(repo, 'src/new.ts'));
    renameSync(join(repo, 'src/from.ts'), join(repo, 'src/to.ts'));
    write(
      'to.ts',
      '// first line to retain\n// second line to retain\nnewPrice();\n',
    );
    git(repo, 'rm', '--', 'src/gone.ts');
    write('ignore.test.ts', 'ignored();');
    const refs = resolveRefs(repo, base, commit());
    write('to.ts', 'dirty();');
    const diff = changes(repo, refs);
    expect(diff).toMatchObject([
      { path: 'src/gone.ts', deleted: 2, changed: [] },
      { path: 'src/new.ts', previous: 'src/old.ts', deleted: 0, changed: [] },
      { path: 'src/to.ts', previous: 'src/from.ts', deleted: 1, changed: [3] },
    ]);
    expect(diff[2]?.source).toContain('newPrice');
    expect(score(measure(repo, diff.slice(0, 2), {}, []))).toBe('N/A');
    expect(() => changes(repo, { ...refs, mergeBase: refs.head })).toThrow(
      'BASE_DRIFT',
    );
    expect(() => changes(repo, { ...refs, head: '--help' })).toThrow(
      'MISSING_OR_AMBIGUOUS_REVISION',
    );
    write('bad name.ts', 'bad();');
    expect(() => changes(repo, resolveRefs(repo, base, commit()))).toThrow();
  } finally {
    a.cleanup();
  }
}, 30000);
it('rejects extra, skipped and substituted test results', () => {
  const test = {
    path: 'scenarios/selected.test.ts',
    title: 'boundary',
    status: 'passed',
    duration: 2,
    errors: [],
  };
  const report = {
    version: 1,
    modules: 1,
    reason: 'passed',
    errors: 0,
    results: [test],
  };
  const call = { version: 1, input: 10, expected: 90000, actual: 90000 };
  checkGroup(report, call, false);
  for (const bad of [
    { ...report, modules: 2, results: [test, test] },
    { ...report, results: [{ ...test, status: 'skipped' }] },
    { ...report, results: [{ ...test, title: 'wholesale shipping' }] },
  ])
    expect(() => checkGroup(bad, call, false)).toThrow();
  expect(() => checkGroup(report, { ...call, input: 50 }, false)).toThrow();
});
const read = (path: string) => readFileSync(path, 'utf8');
const pricing = {
  ...edit,
  path: 'src/pricing.ts',
  source: read('fixtures/mini-cpq/scenarios/s1/pricing.ts'),
  changed: [7, 8, 9],
};
it('times out without credit, propagates cancellation and removes its scratch only', async () => {
  const sibling = allocate('measurements');
  try {
    const before = new Set(readdirSync(resolve('.receipts/measurements')));
    expect(await runGroup([pricing], false, { timeoutMs: 1 })).toMatchObject({
      status: 'unavailable',
      files: [{ mapping: 'timeout' }],
      hits: 0,
      unknown: 3,
    });
    await expect(
      runGroup([pricing], false, { signal: AbortSignal.abort() }),
    ).rejects.toThrow('CANCELLED');
    await expect(runGroup([edit], false, {})).rejects.toThrow('SOURCE_DRIFT');
    expect(existsSync(sibling.root)).toBe(true);
    for (const name of readdirSync(resolve('.receipts/measurements')))
      expect(before.has(name)).toBe(true);
  } finally {
    sibling.cleanup();
  }
}, 30000);

it.each(['runner failed', 'invalid report'])(
  'discards injected %s and cleans scratch',
  async (reason) => {
    let scratch = '';
    const spy = vi
      .spyOn(runner, 'execute')
      .mockImplementationOnce(async (cwd) => {
        scratch = cwd;
        if (reason === 'runner failed') throw new Error('RUNNER_CRASH');
        writeFileSync(join(cwd, 'report.json'), '{}');
        writeFileSync(join(cwd, 'call.json'), '{}');
        return 0;
      });
    try {
      expect(await runGroup([pricing], false, {})).toMatchObject({
        status: 'unavailable',
        files: [{ mapping: reason }],
        eligible: 0,
        hits: 0,
        unknown: 3,
      });
      expect(scratch).toBeTruthy();
      expect(existsSync(scratch)).toBe(false);
    } finally {
      spy.mockRestore();
    }
  },
);

it('reproduces the selected and broad sets from remapped Vitest V8 results', async () => {
  const r = await coverageGap();
  const c = r.optional.coverage;
  if (c === 'not run') throw new Error('MISSING_MEASUREMENT');
  const m = c.measurement;
  expect(m).toMatchObject({
    status: 'complete',
    eligible: 4,
    hits: 2,
    unknown: 0,
    excluded: 5,
    deleted: 1,
    branchHits: 2,
    branchTotal: 6,
  });
  const states = (group: Measurement) =>
    group.files.flatMap((f) =>
      f.lines
        .filter((l) => l.state !== 'excluded')
        .map((l) => [f.path, l.number, l.state]),
    );
  expect(states(m)).toEqual([
    ['src/freight.ts', 3, 'miss'],
    ['src/pricing.ts', 7, 'hit'],
    ['src/pricing.ts', 8, 'hit'],
    ['src/pricing.ts', 9, 'miss'],
  ]);
  expect(m.files[1]?.lines[1]?.branches).toEqual([true, false]);
  expect(m.files[1]?.lines[2]?.branches).toEqual([false, true]);
  const broad = c.comparison.measurement;
  expect(states(broad)).toEqual(states(m).map(([path, n]) => [path, n, 'hit']));
  expect(broad).toMatchObject({
    hits: 4,
    eligible: 4,
    branchHits: 4,
    branchTotal: 6,
  });
  expect(c.selected.map((t) => t.caseId)).toEqual(['boundary/ten']);
  expect(markdown(r)).toContain('50% (2/4)');
  expect(parseReceipt(JSON.stringify(r))).toEqual(r);
  const original = parseReceipt(read('evidence/p3/boundary/receipt.json'));
  expect(original.optional.coverage).toBe('not run');
  expect(r.decisions).toEqual(original.decisions);
  expect(r.checks).toEqual(original.checks);
  expect(r.optional.mutation).toBe('not run');
  expect(r.reproduce.demo).toBe('coverage-gap');
  const archived = parseReceipt(read('evidence/s1/receipt.json')).optional
    .coverage;
  if (archived === 'not run') throw new Error('MISSING_ARCHIVE');
  expect(m).toEqual(archived.measurement);
  expect(broad).toEqual(archived.comparison.measurement);
}, 150000);
it('validates the archived receipt, schema and linked provenance', () => {
  const r = parseReceipt(read('evidence/s1/receipt.json'));
  expect(JSON.parse(read('evidence/s1/receipt.schema.json'))).toEqual(
    coverageSchema(),
  );
  const c = r.optional.coverage;
  if (c === 'not run') throw new Error('MISSING_MEASUREMENT');
  for (const coverage of [
    'not run',
    { ...c, version: 2 },
    { ...c, head: c.mergeBase },
    { ...c, selected: [] },
    { ...c, claimId: 'x' },
    { ...c, measurement: { ...c.measurement, hits: 4 } },
  ])
    expect(
      Receipt.safeParse({ ...r, optional: { ...r.optional, coverage } })
        .success,
    ).toBe(false);
});
it('retains all observations and cleans both groups after invalid map URLs', async () => {
  const real = runner.execute;
  const roots: string[] = [];
  const spy = vi
    .spyOn(runner, 'execute')
    .mockImplementation(async (cwd, limits, mode) => {
      const exit = await real(cwd, limits, mode);
      if (mode === 'coverage') {
        roots.push(cwd);
        const file = join(cwd, 'maps.jsonl');
        const text = read(file);
        writeFileSync(file, text.replace(/"url":"[^"]+"/, '"url":"not-a-url"'));
      }
      return exit;
    });
  try {
    const r = await coverageGap();
    expect(r.observations.map((o) => o.actual)).toEqual([
      100000, 100000, 90000, 90000,
    ]);
    expect(r.overall.priority).toBe('Proven');
    expect(r.optional.coverage).toMatchObject({
      measurement: { status: 'unavailable', unknown: 4 },
      comparison: { measurement: { status: 'unavailable' } },
    });
    expect(markdown(r)).toContain('invalid report');
    expect(roots).toHaveLength(2);
    expect(roots.every((root) => !existsSync(root))).toBe(true);
  } finally {
    spy.mockRestore();
  }
}, 150000);
