import { readFileSync } from 'node:fs';
import { it, expect } from 'vitest';
import { assessClaims } from '../../packages/core/src/contracts/assessment.ts';
import { parseClaims } from '../../packages/core/src/claims/explicit.ts';
import {
  fromReceipt,
  replay,
  stipulated,
} from '../../packages/core/src/evidence/replay.ts';
import {
  Failure,
  type Event,
} from '../../packages/core/src/runners/attempts.ts';
import { summarize } from '../../packages/core/src/rules/attribution.ts';
import { advisory } from '../../packages/core/src/render/advisory.ts';
import { score } from '../../eval/golden-prs/metrics.ts';

const original = fromReceipt(
  JSON.parse(readFileSync('evidence/p3/boundary/receipt.json', 'utf8')),
);
function fixture() {
  const input = structuredClone(original);
  const [claim] = input.declarations.claims;
  const [test] = input.tests;
  if (!claim || !test) throw new Error('MISSING_FIXTURE');
  const decision = () => assessClaims(input).decisions[0];
  return { input, claim, test, decision };
}
const failed = (
  failure: Extract<Event, { kind: 'error' }>['failure'],
): Event[] => [
  { kind: 'error', failure },
  { kind: 'error', failure },
];

it('validates explicit title and body spans and refuses ambiguous boundaries', () => {
  const { input, claim } = fixture();
  const d = input.declarations;
  claim.source = 'body';
  claim.start += 2;
  claim.end += 2;
  d.body = '  ' + claim.excerpt;
  expect(parseClaims(d).claims).toEqual([claim]);
  for (const change of [
    { start: 3 },
    { excerpt: 'Invented' },
    { refs: ['../bad'] },
    { refs: [...claim.refs, ...claim.refs] },
    { examples: [...claim.examples, ...claim.examples] },
    { type: 'feature', verdict: 'Proven' },
  ])
    expect(() =>
      parseClaims({ ...d, claims: [{ ...claim, ...change }] }),
    ).toThrow();
  expect(() =>
    parseClaims({ ...d, claims: [claim, { ...claim, id: 'another' }] }),
  ).toThrow();
  expect(() =>
    parseClaims({
      ...d,
      claims: [
        claim,
        { ...claim, source: 'title', start: 0, end: claim.excerpt.length },
      ],
    }),
  ).toThrow();
});

it.each([
  ['shared setup', 'beforeEach(() => { quantityTotal(10); });\n'],
  ['mock', "vi.mock('../src/pricing.ts');\n"],
  ['dynamic', "it.each([10])('dynamic', () => {});\n"],
  ['duplicate', "it('boundary', () => {});\n"],
])('rejects ambiguous %s even with passing trace data', (_, prefix) => {
  const { test, decision } = fixture();
  test.after = prefix + test.after;
  expect(decision()).toMatchObject({ verdict: 'Unproven', links: [] });
});
it.each([
  ['quantityTotal(10)', 'quantityTotal(11)'],
  ['quantityTotal(10)', 'helper(10)'],
  ['quantityTotal(10)', 'wrap(quantityTotal(10))'],
  ['pricing.ts', 'policies.ts'],
  ['90000', '99999'],
  ["'boundary'", "'wrong'"],
])(
  'a different assertion or identity (%s to %s) cannot prove or contradict the fix',
  (a, b) => {
    const { test, decision } = fixture();
    test.after = test.after.replace(a, b);
    expect(decision()).toMatchObject({ verdict: 'Unproven', links: [] });
  },
);
it('accepts a changed direct assertion and excludes unchanged, renamed or ambiguous originals', () => {
  const { test, decision } = fixture();
  test.before = test.after.replace('90000', '100000');
  expect(decision()?.verdict).toBe('Proven');
  for (const source of [
    test.after,
    test.after.replace("'boundary'", "'other'"),
    'setup();\n' + test.after,
  ]) {
    test.before = source;
    expect(decision()?.verdict).toBe('Unproven');
  }
});
it('excludes a currency symbol assertion unrelated to the target', () => {
  const { test, decision } = fixture();
  test.after =
    "import { expect, it } from 'vitest';\nimport { currency } from '../src/display.ts';\n\nit('boundary', () => {\n  expect(currency).toBe('\\u20b9');\n});\n".replace(
      '\\u20b9',
      '\u20b9',
    );
  test.base = [];
  test.head = [];
  expect(decision()).toMatchObject({
    verdict: 'Unproven',
    reason: 'unrelated',
    links: [],
  });
});
it.each(Failure.options)(
  'keeps %s distinct from an assertion or a contrary observation',
  (failure) => {
    const { test, decision, claim } = fixture();
    test.base = failed(failure);
    expect(decision()).toMatchObject({
      verdict: 'Weak',
      reason: failure === 'crash' ? 'infrastructure' : failure,
    });
    claim.type = 'detection';
    expect(decision()?.verdict).toBe('Unproven');
    claim.type = 'feature';
    expect(decision()?.verdict).toBe('Proven');
    test.head = failed(failure);
    for (const type of [
      'feature',
      'fix',
      'named-tests',
      'detection',
      'refactor',
    ] as const) {
      claim.type = type;
      if (type === 'named-tests') claim.examples = [];
      expect(decision()?.verdict).toBe('Unproven');
    }
  },
);
it('classifies missing attempts and conflicting values without inferring history', () => {
  const { test, decision } = fixture();
  const [mismatch] = test.base;
  if (mismatch?.kind !== 'assertion') throw new Error('EXPECTED_ASSERTION');
  test.base[1] = { ...mismatch, actual: 100001 };
  expect(decision()).toMatchObject({
    verdict: 'Unproven',
    status: 'inconclusive',
    reason: 'flaky',
  });
  test.head.splice(1);
  test.base = [];
  expect(decision()).toMatchObject({ verdict: 'Unproven', reason: 'missing' });
});
it('invalidates forged assertion details and stale case identities', () => {
  const { test, input, decision } = fixture();
  const [pass] = test.head;
  if (pass?.kind !== 'assertion') throw new Error('EXPECTED_ASSERTION');
  for (const altered of [
    { ...pass, actual: 100000 },
    { ...pass, call: null },
    { ...pass, expected: 1 },
  ]) {
    test.head = [altered, altered];
    expect(decision()).toMatchObject({
      verdict: 'Unproven',
      reason: 'invalid',
    });
  }
  for (const change of [
    { path: '../bad' },
    { head: [pass, pass, pass] },
    { revision: 'wrong' },
  ])
    expect(() =>
      assessClaims({ ...input, tests: [{ ...test, ...change }] }),
    ).toThrow();
  input.tests.push(test);
  expect(() => assessClaims(input)).toThrow();
});
it('requires a known defective base for a detection claim and separates it from a fix', () => {
  const { claim, test, decision } = fixture();
  claim.type = 'detection';
  expect(decision()?.verdict).toBe('Proven');
  test.base = test.head;
  expect(decision()?.verdict).toBe('Contradicted');
  test.defectiveBase = false;
  expect(decision()?.verdict).toBe('Unproven');
  claim.type = 'fix';
  expect(decision()?.verdict).toBe('Weak');
  test.head = [];
  expect(decision()?.verdict).toBe('Unproven');
});
it('requires a real equal result for a bounded refactor and never proves universal equivalence', () => {
  const { claim, test, decision } = fixture();
  claim.type = 'refactor';
  expect(decision()?.verdict).toBe('Contradicted');
  test.base = test.head;
  expect(decision()?.verdict).toBe('Proven');
  claim.examples = [];
  expect(decision()?.verdict).toBe('Unproven');
  claim.type = 'documentation';
  expect(decision()).toMatchObject({
    verdict: 'Unproven',
    status: 'not applicable',
  });
});
it('does not upgrade a named set with missing, skipped, unrelated or failed cases', () => {
  const { claim, test, decision } = fixture();
  claim.type = 'named-tests';
  claim.examples = [];
  expect(decision()?.verdict).toBe('Proven');
  claim.refs.push('missing/case');
  expect(decision()?.verdict).toBe('Weak');
  test.head = test.base;
  expect(decision()?.verdict).toBe('Contradicted');
  test.head = failed('skip');
  expect(decision()?.verdict).toBe('Unproven');
});
it('separates mixed claims, suppresses raw input and recomputes the full report on replay', () => {
  const { claim, input } = fixture();
  input.declarations.body = 'Private @owner <script> Docs.';
  input.declarations.claims.push({
    ...claim,
    id: 'docs',
    source: 'body',
    type: 'documentation',
    examples: [],
    start: 24,
    end: 29,
    excerpt: 'Docs.',
  });
  const result = stipulated(input);
  const report = result.assessment;
  expect(report.overall).toMatchObject({
    priority: 'Unproven',
    status: 'partial',
    counts: { Proven: 1, Unproven: 1 },
  });
  expect(advisory(report, result.source)).not.toContain('Private');
  expect(replay(JSON.stringify(result))).toEqual(result);
  report.overall.priority = 'Proven';
  expect(() => replay(JSON.stringify(result))).toThrow('ASSESSMENT_DRIFT');
  expect(() => replay('x'.repeat(1048577))).toThrow('RECEIPT_TOO_LARGE');
});
it('requires nonempty, complete extraction and checks for an all-supported assessment', () => {
  const { input, test } = fixture();
  const report = () => assessClaims(input).overall;
  expect(report().status).toBe('all evaluated claims supported');
  input.declarations.complete = false;
  expect(report().status).toBe('partial');
  input.declarations.complete = true;
  test.head = [];
  expect(report().status).toBe('partial');
  expect(summarize([], true)).toMatchObject({
    priority: null,
    status: 'unavailable',
  });
});
it('counts missing predictions and incorrect strong claims as misses', () => {
  const assessment = assessClaims(original);
  const metrics = score(
    [{ source: 'stipulated', id: 'x', assessment }],
    [
      {
        id: 'x',
        expectations: ['boundary-1', 'missing'].map((claim) => ({
          claim,
          expected: 'Weak',
          failure: 'none',
          links: [],
        })),
      },
    ],
  );
  expect(metrics.correct).toBe(0);
  expect(metrics.mismatches).toHaveLength(2);
  expect(
    metrics.confusion.find((row) => row.expected === 'Proven')
      ?.incorrectPredictions,
  ).toEqual([1, 1]);
});

it('requires every referenced test for complete detection support', () => {
  const { claim, test, decision, input } = fixture();
  claim.type = 'detection';
  claim.refs.push('another/ten');
  expect(decision()?.verdict).toBe('Weak');
  input.tests.push({
    ...test,
    id: 'another/ten',
    path: 'scenarios/other.test.ts',
    head: failed('skip'),
  });
  expect(decision()?.verdict).toBe('Weak');
});
it('resolves every evidence ID and discards inconsistent observations across equivalent cases', () => {
  const { claim, test, input } = fixture();
  claim.type = 'feature';
  claim.refs.push('other/ten');
  input.tests.push({
    ...test,
    id: 'other/ten',
    path: 'scenarios/other.test.ts',
    head: test.base,
  });
  const r = assessClaims(input);
  expect(r.decisions[0]).toMatchObject({
    status: 'inconclusive',
    verdict: 'Unproven',
  });
  expect(r.decisions[0]?.evidenceIds).toEqual(r.evidence.map((o) => o.id));
  expect(advisory(r, '@owner')).not.toContain('@owner');
});
it('never promotes a nearby example to full proof or a contradiction', () => {
  const { claim, test, input, decision } = fixture();
  const [example] = claim.examples;
  if (!example) throw new Error('MISSING_EXAMPLE');
  claim.controls.push(example);
  claim.examples = [
    { target: 'src/pricing.ts#quantityTotal', args: [11], expected: 99000 },
  ];
  expect(decision()?.verdict).toBe('Weak');
  test.head = test.base;
  expect(decision()?.verdict).toBe('Unproven');
  input.tests = [];
  expect(decision()?.verdict).toBe('Unproven');
});

it('keeps a real passing pricing assertion out of an unrelated bundle claim', () => {
  const { claim, input, decision } = fixture();
  claim.type = 'feature';
  claim.examples = [
    {
      target: 'src/policies.ts#bundleDiscount',
      args: [false, true],
      expected: 0,
    },
  ];
  expect(assessClaims(input).checks[0]?.head).toBe('pass');
  expect(decision()).toMatchObject({
    verdict: 'Unproven',
    reason: 'unrelated',
    links: [],
    evidenceIds: [],
  });
});

it('an unrelated pass cannot complete a partially supported claim', () => {
  const { claim, input, decision } = fixture();
  claim.type = 'feature';
  claim.examples.push({
    target: 'src/pricing.ts#quantityTotal',
    args: [9],
    expected: 90000,
  });
  expect(decision()?.verdict).toBe('Weak');
  const alternative = fromReceipt(
    JSON.parse(readFileSync('evidence/p3/already-green/receipt.json', 'utf8')),
  );
  const [extra] = alternative.tests;
  if (!extra) throw new Error('MISSING_CONTROL');
  claim.refs.push(extra.id);
  input.tests.push({ ...extra, path: 'scenarios/eleven.test.ts' });
  expect(decision()).toMatchObject({
    verdict: 'Weak',
    links: ['boundary/ten'],
    excluded: ['already-green/eleven'],
  });
});
