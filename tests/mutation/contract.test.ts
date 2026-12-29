import { readFileSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { join, relative, sep } from 'node:path';
import { expect, it } from 'vitest';
import { allocate } from '../../scripts/scratch.ts';
import {
  parseReceipt,
  mutationSchema,
} from '../../packages/core/src/contracts/receipt.ts';
import { replay } from '../../packages/core/src/evidence/replay.ts';
import { markdown } from '../../packages/core/src/render/markdown.ts';
import {
  Mutation,
  measurement,
  classify,
  summarize,
  operationalFailure,
  type Measurement,
} from '../../packages/core/src/evidence/mutation/contract.ts';
import type {
  Trial,
  Failure,
} from '../../packages/core/src/evidence/mutation/observations.ts';
import { scores } from '../../packages/core/src/evidence/mutation/render.ts';

const raw = readFileSync('evidence/s2/receipt.json', 'utf8');
function fixture() {
  const r = parseReceipt(raw);
  const m = r.optional.mutation;
  if (m === 'not run') throw new Error('ARCHIVE');
  return { r, m, s: m.selected, w: m.wholesale };
}
function at<T>(list: T[], index: number) {
  const item = list[index];
  if (item === undefined) throw new Error('FIXTURE_INDEX');
  return item;
}
function observed(trials: Trial[], index = 0) {
  const t = at(trials, index);
  if ('failure' in t) throw new Error('FIXTURE_FAILURE');
  return t;
}
function failure(t: Trial, reason: Failure): Trial {
  const { group, run, attempt } = t;
  return { group, run, attempt, failure: reason };
}
function loseControl(g: Measurement) {
  return measurement(
    g.manifest.group,
    [failure(at(g.controls, 0), 'timeout')],
    [],
  );
}
it('reproduces the independent oracle in engine order and preserves the S1 verdict', () => {
  const { r, m, s, w } = fixture();
  expect(s.results.map((x) => x.outcome)).toEqual([
    'survived',
    'killed',
    'killed',
    'killed',
    'killed',
    'survived',
    'survived',
    'killed',
    'no coverage',
    'no coverage',
    'no coverage',
    'no coverage',
  ]);
  expect(w.results.map((x) => x.outcome)).toEqual([
    'survived',
    'survived',
    'survived',
    'survived',
    'survived',
    'killed',
    'killed',
    'killed',
    'survived',
    'killed',
    'killed',
    'killed',
  ]);
  expect(s.summary).toMatchObject({
    score: '5/8',
    completion: '8/12',
    status: 'partial',
    eligible: 12,
    scored: 8,
  });
  expect(w.summary).toMatchObject({
    score: '6/12',
    completion: '12/12',
    status: 'complete',
  });
  expect(operationalFailure(m)).toBe(false);
  expect(r.decisions).toEqual(
    parseReceipt(readFileSync('evidence/s1/receipt.json', 'utf8')).decisions,
  );
  expect(markdown(r)).toContain('New mutation execution');
  expect(
    JSON.parse(readFileSync('evidence/s2/receipt.schema.json', 'utf8')),
  ).toEqual(mutationSchema());
  expect(() => replay(raw + ' '.repeat(1048576))).toThrow('RECEIPT_TOO_LARGE');
});
it.each([
  'skip',
  'fail',
  'wrong invocation',
  'wrong operand',
  'duplicate invocation',
  'loaded hash',
  'missing call',
  'missing repeat',
  'missing dry control',
  'no control',
  'dry omission',
  'identity',
  'manifest',
  'absent manifest',
  'swap',
  'unrelated',
  'substitute test',
  'control timeout',
])('rejects a dirty control or manifest: %s', (fault) => {
  const { m, s, w } = fixture(),
    t = observed(s.controls, 1),
    call = at(t.calls, 0);
  if (fault === 'skip') Object.assign(t, { status: 'skipped' });
  if (fault === 'fail') Object.assign(t, { status: 'failed', exit: 1 });
  if (fault === 'wrong invocation') call.input = 11;
  if (fault === 'wrong operand') call.expected = 1;
  if (fault === 'duplicate invocation') t.calls.push(call);
  if (fault === 'loaded hash') t.loaded[1] = s.manifest.test;
  if (fault === 'missing call') t.calls = [];
  if (fault === 'missing repeat') s.controls.splice(1, 1);
  if (fault === 'missing dry control') s.controls.pop();
  if (fault === 'no control') s.controls = [];
  if (fault === 'dry omission')
    at(observed(s.controls, 2).calls, 0).covered = {};
  if (fault === 'identity') s.manifest.group = 'wholesale';
  if (fault === 'manifest') s.manifest.test = w.manifest.test;
  if (fault === 'absent manifest') Reflect.deleteProperty(w, 'manifest');
  if (fault === 'swap') Object.assign(m, { selected: w, wholesale: s });
  if (fault === 'unrelated') s.manifest.path = 'scenarios/other.test.ts';
  if (fault === 'substitute test') s.manifest.title = 'wholesale shipping';
  if (fault === 'control timeout') s.controls = [failure(t, 'timeout')];
  expect(Mutation.safeParse(m).success).toBe(false);
});
it.each([
  'missing',
  'duplicate',
  'id',
  'native',
  'path',
  'digest',
  'column',
  'line',
  'operator',
  'original',
  'after',
  'swap',
  'arm',
  'hits',
  'false kill',
  'lost kill',
  'false survivor',
  'inflated credit',
  'activation',
  'trial group',
  'extra attempt',
  'missing attempt',
  'flaky',
  'wrong assertion',
  'missing error',
  'loaded',
  'reason',
  'dropped freight',
  'early freight',
  'wrong denominator',
  'scored',
  'status',
  'count',
  'score',
  'over completion',
  'false exclusion',
  'false equivalent',
  'unknown outcome',
  'negative',
  'zero',
  'unexpected',
  'version',
  'config',
  'claim',
  'head',
  'blob',
  'unlinked',
  'extra field',
])('rejects coordinated mutation tampering: %s', (fault) => {
  const { r, m, s, w } = fixture();
  const row = at(s.results, 6),
    kill = at(s.results, 2),
    t = observed(row.trials),
    k = observed(kill.trials);
  const call = at(t.calls, 0);
  switch (fault) {
    case 'missing':
      s.results.splice(6, 1);
      break;
    case 'duplicate':
      s.results[6] = at(s.results, 5);
      break;
    case 'id':
      row.identity.id = kill.identity.id;
      break;
    case 'native':
      row.identity.nativeId = '1';
      break;
    case 'path':
      Object.assign(row.identity, { path: '../src/pricing.ts' });
      break;
    case 'digest':
      row.identity.source = s.manifest.test;
      break;
    case 'column':
      row.identity.column++;
      break;
    case 'line':
      row.identity.line = 11;
      break;
    case 'operator':
      row.identity.operator = 'ConditionalExpression';
      break;
    case 'original':
      row.identity.before = 'quantity > 50';
      break;
    case 'after':
      row.identity.after = 'true';
      break;
    case 'swap':
      row.trials = at(w.results, 6).trials;
      break;
    case 'arm':
      call.covered = {};
      break;
    case 'hits':
      call.hits = 0;
      break;
    case 'false kill':
      Object.assign(row, { outcome: 'killed', reason: 'repeated assertion' });
      break;
    case 'lost kill':
      Object.assign(kill, { outcome: 'survived', reason: 'repeated pass' });
      break;
    case 'false survivor':
      Object.assign(at(s.results, 10), {
        outcome: 'survived',
        reason: 'repeated pass',
      });
      break;
    case 'inflated credit':
      for (const attempt of row.trials) {
        if ('failure' in attempt) throw new Error('BAD_FIXTURE');
        Object.assign(at(attempt.calls, 0), { actual: 85000 });
        Object.assign(attempt, {
          exit: 1,
          status: 'failed',
          assertion: {
            name: 'AssertionError',
            expected: '90000',
            actual: '85000',
          },
        });
      }
      Object.assign(row, { outcome: 'killed', reason: 'repeated assertion' });
      break;
    case 'activation':
      call.active = '7';
      break;
    case 'trial group':
      t.group = 'wholesale';
      break;
    case 'extra attempt':
      row.trials.push(t);
      break;
    case 'missing attempt':
      row.trials.pop();
      break;
    case 'flaky':
      call.actual = 100000;
      break;
    case 'wrong assertion':
      if (k.assertion) k.assertion.expected = '1';
      break;
    case 'missing error':
      k.assertion = null;
      break;
    case 'loaded':
      t.loaded.pop();
      break;
    case 'reason':
      row.reason = 'inactive target';
      break;
    case 'dropped freight':
      observed(at(w.results, 10).trials).calls.pop();
      break;
    case 'early freight':
      observed(at(w.results, 6).trials).calls.push(
        at(observed(w.controls).calls, 1),
      );
      break;
    case 'wrong denominator':
      w.summary.eligible--;
      break;
    case 'scored':
      w.summary.scored--;
      break;
    case 'status':
      w.summary.status = 'unavailable';
      break;
    case 'count':
      w.summary.counts.killed++;
      break;
    case 'score':
      w.summary.score = '12/12';
      break;
    case 'over completion':
      w.summary.completion = '13/12';
      break;
    case 'false exclusion':
      row.outcome = 'excluded';
      break;
    case 'false equivalent':
      row.outcome = 'suspected equivalent';
      break;
    case 'unknown outcome':
      Object.assign(row, { outcome: 'detected' });
      break;
    case 'negative':
      w.summary.scored = -1;
      break;
    case 'zero':
      w.summary.completion = '0/0';
      break;
    case 'unexpected':
      Object.assign(m, { raw: true });
      break;
    case 'version':
      Object.assign(m, { version: 2 });
      break;
    case 'config':
      Object.assign(m, { config: m.generator });
      break;
    case 'claim':
      Object.assign(m, { claimId: 'replacement' });
      break;
    case 'head':
      m.head = m.mergeBase;
      break;
    case 'blob':
      m.blob = m.head;
      break;
    case 'unlinked':
      r.optional.coverage = 'not run';
      break;
    case 'extra field':
      Object.assign(t, { other: 1 });
      break;
  }
  s.summary = summarize(s.results, true);
  expect(() => parseReceipt(JSON.stringify(r))).toThrow(
    /INFEASIBLE_MUTATION|BROKEN_EVIDENCE_LINK|invalid|unrecognized/i,
  );
  expect(() => markdown(r)).toThrow();
});
it.each([
  'timeout',
  'invalid',
  'runner failure',
  'missing report',
  'invalid report',
  'inconsistent observation',
  'budget',
  'cancelled',
] as const)('preserves earlier outcomes and withholds %s', (reason) => {
  const { m, s } = fixture();
  m.selected = measurement(
    'selected',
    s.controls,
    s.results.map((r, i) =>
      i < 5 ? r.trials : [failure(at(r.trials, 0), reason)],
    ),
  );
  if (reason === 'cancelled' || reason === 'budget') {
    expect(() => Mutation.parse(m)).toThrow('INFEASIBLE_MUTATION');
    m.wholesale = measurement(
      'wholesale',
      [failure(at(m.wholesale.controls, 0), reason)],
      [],
    );
  }
  const { summary, results } = Mutation.parse(m).selected;
  expect(summary.completion).toBe('5/12');
  expect(summary.score).toBe('4/5');
  expect(scores(m.selected)).not.toContain('%');
  expect(at(results, 5).outcome).toBe(
    reason === 'budget' || reason === 'cancelled'
      ? 'unevaluated'
      : reason === 'invalid' || reason === 'timeout'
        ? reason
        : 'inconclusive',
  );
  expect(operationalFailure(m)).toBe(true);
});
it('handles empty inventory, unscored records, review holds and flakiness', () => {
  expect(summarize([], true)).toMatchObject({
    status: 'not applicable',
    score: 'N/A',
    completion: 'N/A',
  });
  expect(
    summarize(
      [
        { outcome: 'excluded' },
        { outcome: 'suspected equivalent' },
        { outcome: 'timeout' },
      ],
      true,
    ),
  ).toMatchObject({ eligible: 2, scored: 0, score: 'N/A', completion: '0/2' });
  const trials = at(fixture().s.results, 2).trials;
  expect(classify(trials, 'suspected equivalent').outcome).toBe(
    'suspected equivalent',
  );
  expect(classify(trials, 'excluded').outcome).toBe('excluded');
  observed(trials, 1).status = 'passed';
  expect(classify(trials).outcome).toBe('inconclusive');
});
it.each(['measured', 'partial', 'unavailable', 'replacement', 'tampered'])(
  'CLI replay %s',
  (state) => {
    const { r, m, s, w } = fixture();
    if (state === 'partial' || state === 'unavailable')
      m.selected = loseControl(s);
    if (state === 'unavailable') m.wholesale = loseControl(w);
    if (state === 'tampered') s.results.pop();
    const a = allocate('reports');
    try {
      const file = join(a.root, 'receipt.json');
      writeFileSync(file, JSON.stringify(r), { flag: 'wx' });
      const p = relative('.', file).split(sep).join('/');
      const args =
        state === 'replacement'
          ? ['--claims', p, 'evidence/p4/claims.json']
          : [p];
      const result = spawnSync(
        process.execPath,
        ['packages/cli/src/replay.ts', ...args],
        { encoding: 'utf8', timeout: 10000 },
      );
      if (state === 'tampered') {
        expect(result.status).toBe(1);
        expect(result.stderr).toContain('INVALID_RECEIPT');
        return;
      }
      expect(result.status).toBe(0);
      if (state === 'replacement') {
        expect(result.stdout).toContain('mutations are also withheld');
        expect(result.stdout).not.toContain('5/8');
        return;
      }
      expect(result.stdout).toContain('Recorded mutation evidence');
      expect(result.stdout).not.toContain('Mutation not run');
      expect(result.stdout).toContain(
        state === 'measured' ? 'score 5/8' : 'unavailable · score N/A',
      );
      expect(result.stdout).toContain(
        state === 'unavailable' ? 'completion 0/12' : 'completion 12/12',
      );
    } finally {
      a.cleanup();
    }
  },
);
