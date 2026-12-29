import { invocations } from '../../packages/core/src/evidence/coverage/profile.ts';
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve, relative, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import {
  TraceMap,
  decodedMappings,
  encodedMappings,
} from '@jridgewell/trace-mapping';
import { z } from 'zod';
import { expect, it, beforeAll } from 'vitest';
import { allocate } from '../../scripts/scratch.ts';
import { inputs } from '../../packages/core/src/git/files.ts';
import { execute } from '../../packages/core/src/runners/process.ts';
import { measure } from '../../packages/core/src/evidence/coverage/map.ts';
import {
  totals,
  Measurement,
} from '../../packages/core/src/evidence/coverage/contract.ts';
import {
  parseReceipt,
  Receipt,
} from '../../packages/core/src/contracts/receipt.ts';
import { markdown } from '../../packages/core/src/render/markdown.ts';

const read = (p: string) => readFileSync(p, 'utf8');
const dir = 'fixtures/mini-cpq/scenarios/s1/';
const diff = ['freight.ts', 'pricing.ts'].map((file, i) => ({
  path: 'src/' + file,
  source: read(dir + file),
  previous: null,
  deleted: i,
  changed: i ? [6, 7, 8, 9, 10] : [1, 2, 3, 4],
}));
const transform = z.looseObject({
  url: z.string(),
  code: z.string(),
  map: z.looseObject({
    version: z.literal(3),
    sources: z.array(z.string()),
    names: z.array(z.string()),
    mappings: z.string(),
  }),
});
const record = z.looseObject({
  statementMap: z.record(z.string(), z.unknown()),
  s: z.record(z.string(), z.number()),
  f: z.record(z.string(), z.number()),
  b: z.record(z.string(), z.array(z.number())),
  branchMap: z.record(
    z.string(),
    z.looseObject({
      type: z.string(),
      line: z.number(),
      locations: z.array(z.unknown()),
    }),
  ),
  meta: z.looseObject({ lastBranch: z.number() }),
});

// Test-only transform faults before the real provider remaps and captures the same map.
async function sample(broad: boolean, redirect = false) {
  const a = allocate('probes');
  try {
    const { root } = a;
    let hook = read(dir + 'provider.mjs');
    if (redirect)
      hook =
        `import {TraceMap,decodedMappings,encodedMappings} from '@jridgewell/trace-mapping';\n` +
        hook.replace(
          'appendFileSync(',
          `
 if(url.endsWith('/pricing.ts')){
   const rows=decodedMappings(new TraceMap(result.map));
   rows[9]=${broad ? '[[2]]' : '[[2,0,10,16],[14,0,10,27]]'};
   rows[11]=[[1,0,8,2],[7,0,8,3],[15,0,8,4],[26,0,8,16]];
   result={...result,map:{...result.map,mappings:encodedMappings(new TraceMap({...result.map,mappings:rows}))}};
 }
 appendFileSync(`,
        );
    const files = {
      ...inputs('boundary', true).head,
      'provider.mjs': hook,
      'measure.mjs': read(dir + 'measure.mjs'),
      ...(broad
        ? { 'scenarios/wholesale.test.ts': read(dir + 'suite.txt') }
        : {}),
    };
    for (const [p, bytes] of Object.entries(files)) {
      const path = resolve(root, p);
      mkdirSync(dirname(path), { recursive: true });
      writeFileSync(path, bytes, { flag: 'wx' });
    }
    expect(await execute(root, {}, 'coverage')).toBe(0);
    const raw = z
      .record(z.string(), record)
      .parse(JSON.parse(read(resolve(root, 'metrics/coverage-final.json'))));
    const maps = read(resolve(root, 'maps.jsonl'))
      .trim()
      .split('\n')
      .map((line) => transform.parse(JSON.parse(line)));
    const freight = raw[resolve(root, 'src/freight.ts')],
      pricing = raw[resolve(root, 'src/pricing.ts')];
    const map = maps.find((m) => m.url.endsWith('/pricing.ts'));
    if (!pricing || !freight || !map) throw new Error('MISSING_CAPTURE');
    return { root, raw, maps, freight, pricing, map, broad };
  } finally {
    a.cleanup();
  }
}
type Sample = Awaited<ReturnType<typeof sample>>;
let selected: Sample, control: Sample;
beforeAll(async () => {
  selected = await sample(false);
  control = await sample(true);
}, 70000);
function collect({ root, raw, maps, broad }: Sample) {
  return measure(root, diff, raw, maps, undefined, invocations(broad, 10));
}
it.each([false, true])(
  'H01 real V8 redirect, broad %s',
  async (broad) => {
    const s = await sample(broad, true);
    // The real remapper assigns total's count to L9 before validation.
    const statement = Object.entries(s.pricing.statementMap).find(
      ([, v]) =>
        z.object({ start: z.object({ line: z.literal(9) }) }).safeParse(v)
          .success,
    );
    expect(statement && s.pricing.s[statement[0]]).toBe(broad ? 2 : 1);
    const m = collect(s);
    expect(m.files[1]?.mapping).toBe('invalid map');
    expect(m.status).toBe('partial');
    expect(m.files[1]?.lines[3]?.state).toBe('unknown');
  },
  35000,
);
it('checks genuine raw arm order, unimported freight and the implicit else', () => {
  for (const s of [selected, control]) {
    expect(s.pricing.b[2]).toEqual(s.broad ? [2, 0] : [1, 0]);
    expect(s.pricing.b[3]).toEqual(s.broad ? [1, 1] : [0, 1]);
    expect(s.pricing.branchMap[3]?.locations[1]).toEqual({
      start: {},
      end: {},
    });
    expect(s.freight.b[0]).toEqual(s.broad ? [1, 0] : [0, 0]);
    expect(collect(s)).toMatchObject({
      status: 'complete',
      eligible: 4,
      hits: s.broad ? 4 : 2,
      branchTotal: 6,
      branchHits: s.broad ? 4 : 2,
    });
  }
});
it.each([
  'loss',
  'comment',
  'move',
  'duplicate generated',
  'duplicate original',
  'generated bounds',
  'unmapped',
  'truncated',
  'code',
])('H01 rejects %s', (fault) => {
  const s = structuredClone(control);
  const { map } = s.map;
  const rows = [...decodedMappings(new TraceMap(map))];
  const assignment = rows[9];
  if (!assignment) throw new Error('MISSING_ROW');
  if (fault === 'loss') rows[9] = [];
  if (fault === 'comment') {
    rows[6] = assignment;
    rows[9] = [[2]];
  }
  if (fault === 'move') {
    rows[11] = assignment;
    rows[9] = [[2]];
  }
  if (fault === 'duplicate generated')
    rows[9] = [
      [2, 0, 8, 4],
      [2, 0, 8, 16],
    ];
  if (fault === 'duplicate original') rows[6] = assignment;
  if (fault === 'generated bounds') rows[9] = [[999, 0, 8, 4]];
  if (fault === 'unmapped') rows[7] = [[1], ...(rows[7]?.slice(1) ?? [])];
  if (fault === 'truncated') rows.length = 11;
  if (fault === 'code') s.map.code = s.map.code.replace('8500', '8501');
  map.mappings = encodedMappings(new TraceMap({ ...map, mappings: rows }));
  expect(collect(s).status).toBe('partial');
});
it.each([1, 100])('H03 rejects %i freight returns without calls', (count) => {
  const s = structuredClone(selected);
  s.freight.s[0] = count;
  expect(collect(s).files[0]?.lines[2]?.state).toBe('unknown');
});
it.each([
  'return',
  'body',
  'throw',
  'calls',
  'assignment',
  'function location',
])('H03 rejects impossible %s', (fault) => {
  const s = structuredClone(control);
  if (fault === 'return') s.freight.s[0] = 0;
  if (fault === 'body') s.pricing.s[2] = 3;
  if (fault === 'throw') s.pricing.s[7] = 1;
  if (fault === 'calls') s.pricing.f[0] = 1;
  if (fault === 'assignment') s.pricing.s[4] = 2;
  if (fault === 'function location')
    s.freight.fnMap = {
      0: {
        name: 'freight',
        line: 2,
        loc: { start: { line: 2, column: 49 }, end: { line: 4, column: null } },
        decl: { start: { line: 2, column: 16 }, end: { line: 2, column: 23 } },
      },
    };
  expect(collect(s).status).not.toBe('complete');
});
it.each([
  'removed',
  'duplicate',
  'arity',
  'order',
  'decision',
  'type',
  'impossible',
  'miss',
  'missing',
])('M02 withholds invalid arms, keeps reliable lines: %s', (fault) => {
  const s = structuredClone(selected);
  const r = s.freight,
    b = r.branchMap[0];
  if (!b) throw new Error('MISSING_BRANCH');
  if (fault === 'removed') {
    r.branchMap = {};
    r.b = {};
    r.meta.lastBranch = 0;
  }
  if (fault === 'duplicate') b.locations[1] = b.locations[0];
  if (fault === 'arity') {
    b.locations.pop();
    r.b[0] = [0];
  }
  if (fault === 'order') b.locations.reverse();
  if (fault === 'decision') b.line = 2;
  if (fault === 'type') b.type = 'if';
  if (fault === 'impossible') s.pricing.b[2] = [1, 1];
  if (fault === 'miss') r.b[0] = [1, 0];
  if (fault === 'missing') r.b = {};
  const m = collect(s);
  expect(m).toMatchObject({ hits: 2, eligible: 4, status: 'partial' });
  expect(m.files[fault === 'impossible' ? 1 : 0]?.mapping).toBe(
    'branches unavailable',
  );
});
it.each([
  'not-a-url',
  'https://example.org/a',
  'data:text/plain,bad',
  'file:///wrong%2Ffile',
  'file:///bad%ZZ',
  '?alias',
  '#fragment',
  'alias',
])('L01 rejects %s with the stable diagnostic', (bad) => {
  const s = structuredClone(selected);
  const url = pathToFileURL(resolve(s.root, 'src/pricing.ts')).href;
  s.map.url =
    bad === 'alias'
      ? url.replace('pricing', '%70ricing')
      : bad.startsWith('?') || bad.startsWith('#')
        ? url + bad
        : bad;
  expect(() => collect(s)).toThrow('INVALID_MAP_PATH');
});
function archive() {
  const r = parseReceipt(read('evidence/s1/receipt.json'));
  const c = r.optional.coverage;
  if (c === 'not run') throw new Error('MISSING_ARCHIVE');
  return { r, c, m: c.measurement, b: c.comparison.measurement };
}
function update(m: Measurement) {
  Object.assign(m, totals(m.files));
}
function absent(m: Measurement, reason: 'missing map' | 'timeout') {
  for (const f of m.files) {
    if (reason === 'missing map' && f.path !== 'src/freight.ts') continue;
    f.mapping = reason;
    for (const l of f.lines)
      if (l.state !== 'excluded')
        Object.assign(l, { state: 'unknown', branches: null });
  }
  update(m);
}
it.each([
  'droppedMiss',
  'droppedUnknown',
  'comment',
  'remove',
  'arity',
  'missed arms',
  'missing arms',
  'invalid map',
])('H02/M02 rejects coordinated %s', (fault) => {
  const { r, m, b } = archive();
  for (const group of [m, b]) {
    const [f, p] = group.files;
    if (!f || !p) throw new Error('MISSING_FILES');
    if (fault === 'droppedUnknown') f.mapping = 'missing map';
    if (fault.startsWith('dropped'))
      for (const l of [f.lines[2], p.lines[3]])
        if (l) Object.assign(l, { state: 'excluded', branches: null });
    if (fault === 'comment' && p.lines[0]) p.lines[0].state = 'hit';
    if (fault === 'remove') p.lines.splice(3, 1);
    if (fault === 'arity' && p.lines[1]) p.lines[1].branches = [true];
    if (fault === 'missed arms' && f.lines[2])
      f.lines[2].branches = [true, false];
    if (fault === 'missing arms' && p.lines[1]) p.lines[1].branches = null;
    if (fault === 'invalid map') f.mapping = 'invalid map';
    update(group);
  }
  expect(Receipt.safeParse(r).success).toBe(false);
});
it.each(['swap', 'lost line', 'lost arm', 'manifest', 'control'])(
  'M01 rejects %s',
  (fault) => {
    const { r, c, m, b } = archive();
    if (fault === 'swap') {
      Object.assign(c, { measurement: b });
      Object.assign(c.comparison, { measurement: m });
    }
    const line = b.files[1]?.lines[1];
    if (fault === 'lost line' && line)
      Object.assign(line, { state: 'miss', branches: [false, false] });
    if (fault === 'lost arm' && line) line.branches = [false, true];
    if (fault === 'manifest')
      Object.assign(c.selected[0], { testSha256: c.comparison.testSha256 });
    if (fault === 'control')
      Object.assign(c.comparison, { testSha256: c.selected[0].testSha256 });
    update(b);
    expect(() => markdown(r)).toThrow();
  },
);
it('allows equal partial evidence and independently unavailable groups', () => {
  const { r, m, b } = archive();
  // Only L7 is observed. Its two arm flags really are identical across groups.
  for (const group of [m, b]) {
    absent(group, 'missing map');
    const pricing = group.files[1];
    if (!pricing) throw new Error('MISSING_PRICING');
    pricing.mapping = 'incomplete';
    for (const line of pricing.lines)
      if ([8, 9].includes(line.number))
        Object.assign(line, { state: 'unknown', branches: null });
    update(group);
  }
  expect(m.files).toEqual(b.files);
  expect(m).toMatchObject({ status: 'partial', hits: 1, unknown: 3 });
  Receipt.parse(r);
  for (const key of ['m', 'b'] as const) {
    const a = archive();
    absent(a[key], 'timeout');
    Receipt.parse(a.r);
  }
});
function executable(m: Measurement, number: number) {
  const line = m.files.flatMap((f) => f.lines).find((l) => l.number === number);
  if (!line || line.state === 'excluded') throw new Error('MISSING_LINE');
  return line;
}
function suppress(m: Measurement, ...numbers: number[]) {
  for (const n of numbers) {
    const line = executable(m, n);
    line.state = 'miss';
    line.branches = line.branches && [false, false];
  }
}
function losePricingArms(m: Measurement) {
  const p = m.files[1];
  if (!p) throw new Error('MISSING_PRICING');
  p.mapping = 'branches unavailable';
  for (const l of p.lines) l.branches = null;
  update(m);
}
type Edit = (selected: Measurement, broad: Measurement) => void;
const timeout: Edit = (m) => absent(m, 'timeout');
const removeElse: Edit = (_, b) => {
  executable(b, 8).branches = [true, false];
};
const faults: [string, Edit, Edit?][] = [
  ['earlyMiss', (m) => suppress(m, 7)],
  ['selected condition', (m) => suppress(m, 8)],
  ['selected zero', (m) => suppress(m, 7, 8)],
  ['broader zero', (_, b) => suppress(b, 3, 7, 8, 9), timeout],
  [
    'bothZero',
    (m, b) => {
      for (const g of [m, b]) suppress(g, 3, 7, 8, 9);
    },
  ],
  [
    'lostTier',
    (m, b) => {
      for (const g of [m, b]) suppress(g, 7);
    },
  ],
  [
    'lostDecision',
    (m, b) => {
      for (const g of [m, b]) suppress(g, 8, 9);
    },
  ],
  ['noFreight', (_, b) => suppress(b, 3)],
  [
    'noIf',
    (_, b) => suppress(b, 8),
    (m, b) => {
      timeout(m, b);
      losePricingArms(b);
    },
  ],
  [
    'missing assignment without arms',
    (_, b) => suppress(b, 9),
    (_, b) => losePricingArms(b),
  ],
  ['lostElse', removeElse, timeout],
  ['suppressedElse', removeElse, losePricingArms],
  [
    'missing true arm',
    (_, b) => {
      executable(b, 8).branches = [false, true];
    },
  ],
  [
    'missing selected else',
    (m) => suppress(m, 8),
    (_, b) => absent(b, 'timeout'),
  ],
  [
    'no arm on hit',
    (m) => {
      executable(m, 7).branches = [false, false];
    },
  ],
  [
    'wrong tier arm',
    (m) => {
      executable(m, 7).branches = [false, true];
    },
  ],
  ['partial omission', (m) => suppress(m, 7), (m) => absent(m, 'missing map')],
  [
    'copied complete evidence',
    (m, b) => {
      b.files = structuredClone(m.files);
    },
  ],
];
it.each(faults)(
  'RH01 rejects %s with consistent summaries',
  (_, edit, prepare) => {
    const { r, m, b } = archive();
    prepare?.(m, b);
    expect(parseReceipt(JSON.stringify(r))).toEqual(r);
    expect(markdown(r)).toContain('Proven');
    edit(m, b);
    for (const group of [m, b]) {
      update(group);
      // A structural measurement with accurate arithmetic can still be impossible.
      Measurement.parse({ files: group.files, ...totals(group.files) });
    }
    expect(() => parseReceipt(JSON.stringify(r))).toThrow(
      'INFEASIBLE_COVERAGE',
    );
    expect(() => markdown(r)).toThrow('INFEASIBLE_COVERAGE');
  },
);
it('RH01 CLI accepts branch loss but rejects a suppressed broader else', () => {
  const { r, m, b } = archive();
  losePricingArms(m);
  const a = allocate('reports');
  try {
    const file = resolve(a.root, 'receipt.json');
    const run = () => {
      writeFileSync(file, JSON.stringify(r));
      return spawnSync(
        process.execPath,
        [
          'packages/cli/src/replay.ts',
          relative('.', file).split(sep).join('/'),
        ],
        { encoding: 'utf8', timeout: 8000 },
      );
    };
    const ok = run();
    expect(ok.status).toBe(0);
    expect(ok.stdout).toContain('branch arms 4/6');
    removeElse(m, b);
    update(b);
    expect(b.branchHits).toBe(3);
    const bad = run();
    expect(bad.status).toBe(1);
    expect(bad.stderr).toContain('INVALID_RECEIPT');
    expect(bad.stdout).toBe('');
  } finally {
    a.cleanup();
  }
});
it.each([
  'complete',
  'partial',
  'unavailable',
  'replacement',
  'branches unavailable',
])('M03 CLI replay of %s coverage', (state) => {
  const { r, m } = archive();
  if (state === 'branches unavailable') {
    const s = structuredClone(selected);
    s.freight.b = {};
    Object.assign(m, collect(s));
  }
  if (state === 'partial') absent(m, 'missing map');
  if (state === 'unavailable') absent(m, 'timeout');
  const a = allocate('reports');
  try {
    const file = resolve(a.root, 'receipt.json');
    writeFileSync(file, JSON.stringify(r), { flag: 'wx' });
    const path = relative('.', file).split(sep).join('/');
    const args =
      state === 'replacement'
        ? ['--claims', path, 'evidence/p4/claims.json']
        : [path];
    const result = spawnSync(
      process.execPath,
      ['packages/cli/src/replay.ts', ...args],
      { encoding: 'utf8', timeout: 8000 },
    );
    expect(result.status).toBe(0);
    expect(result.stdout).not.toContain('Coverage and mutation not run');
    if (state === 'replacement') {
      expect(result.stdout).toContain('not attributed to replacement claims');
      expect(result.stdout).not.toContain('2/4');
    } else {
      expect(result.stdout).toContain('Recorded coverage');
      expect(result.stdout).toContain(state);
      if (state !== 'complete')
        expect(result.stdout).toContain('branch arms unavailable');
      expect(result.stdout).toContain('npm run demo -- coverage-gap');
      expect(result.stdout).toContain('priority Proven');
      expect(result.stdout).toContain('Mutation not run');
    }
  } finally {
    a.cleanup();
  }
});
it('M02 does not accept renumbered branch IDs with matching values', () => {
  const s = structuredClone(selected);
  const b = s.freight.branchMap[0];
  if (!b) throw new Error('MISSING_BRANCH');
  s.freight.branchMap = { 1: b };
  s.freight.b = { 1: [0, 0] };
  expect(collect(s).status).toBe('partial');
});
it.each([
  'two arms',
  'freight credit',
  'group',
  'group tests',
  'stripped manifest',
  'lost selected else',
])('rejects %s even after coordinated edits', (fault) => {
  const { r, m, b } = archive();
  if (fault === 'group') {
    Object.assign(m, { group: 'broader' });
    Object.assign(b, { group: 'selected' });
  }
  if (fault === 'group tests') Object.assign(m, { tests: b.tests });
  if (fault === 'stripped manifest') {
    Reflect.deleteProperty(m, 'group');
    Reflect.deleteProperty(m, 'tests');
  }
  if (fault === 'lost selected else' && b.files[1]?.lines[2])
    b.files[1].lines[2].branches = [true, false];
  for (const group of [m, b]) {
    const d = group.files[1]?.lines[1],
      f = group.files[0]?.lines[2];
    if (fault === 'two arms' && d) d.branches = [true, true];
    if (fault === 'freight credit' && f)
      Object.assign(f, { state: 'hit', branches: [true, false] });
    update(group);
  }
  expect(Receipt.safeParse(r).success).toBe(false);
});
it.each([
  'missing function',
  'missing statement',
  'fractional',
  'negative',
  'unsafe',
])('H03 invalid %s', (fault) => {
  const s = structuredClone(selected);
  if (fault === 'missing function') s.freight.f = {};
  if (fault === 'missing statement') s.freight.s = {};
  if (fault === 'fractional') s.pricing.f[0] = 0.5;
  if (fault === 'negative') s.freight.b[0] = [-1, 1];
  if (fault === 'unsafe') s.pricing.s[0] = Number.MAX_SAFE_INTEGER + 1;
  expect(() => collect(s)).toThrow();
});
it('H03 counts two statement starts on one line once', () => {
  const path = resolve('src/one.ts'),
    url = pathToFileURL(path).href;
  const source = 'a();b();';
  const span = (column: number) => ({
    start: { line: 1, column },
    end: { line: 1, column: column + 4 },
  });
  const row = {
    path,
    statementMap: { 0: span(0), 1: span(4) },
    s: { 0: 1, 1: 0 },
    fnMap: {},
    f: {},
    branchMap: {},
    b: {},
    meta: {
      lastStatement: 2,
      lastFunction: 0,
      lastBranch: 0,
      seen: {},
      fnNames: {},
    },
  };
  const map = {
    version: 3,
    sources: [url],
    sourcesContent: [source],
    names: [],
    mappings: 'AAAA,IAAI',
  };
  expect(
    measure(
      resolve('.'),
      [
        {
          source,
          path: 'src/one.ts',
          changed: [1],
          deleted: 0,
          previous: null,
        },
      ],
      { [path]: row },
      [{ url, map, code: source }],
    ),
  ).toMatchObject({ hits: 1, eligible: 1 });
});
it.each(['file', 'map', 'arms', 'cross-group'])(
  'withholds score on %s loss or substitution',
  (fault) => {
    const s = structuredClone(control);
    if (fault === 'file')
      Reflect.deleteProperty(s.raw, resolve(s.root, 'src/freight.ts'));
    if (fault === 'map') s.maps = [s.map];
    if (fault === 'arms') s.freight.b = {};
    if (fault === 'cross-group') s.broad = false;
    const { r, b } = archive();
    const result = collect(s);
    expect(result.status).toBe('partial');
    Object.assign(b, result);
    const doc = markdown(r);
    expect(doc).not.toContain('100%');
    expect(doc).toContain('mapped branch arms unavailable');
    expect(doc).toContain('Proven');
    expect(result.unknown).toBe(
      fault === 'arms' ? 0 : fault === 'cross-group' ? 4 : 1,
    );
  },
);
