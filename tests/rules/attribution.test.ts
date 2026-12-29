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
  const green = fromReceipt(
    JSON.parse(readFileSync('evidence/p3/already-green/receipt.json', 'utf8')),
  );
  expect(assessClaims(green).decisions[0]?.verdict).toBe('Contradicted');
  test.base = test.head;
  // A pass at ten contradicts the pinned seed itself and cannot support either strong verdict.
  expect(decision()?.reason).toBe('inconsistent-base');
  test.baseDigest = '0'.repeat(64);
  test.defectiveBase = true;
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
function secondTen(
  test: ReturnType<typeof fixture>['test'],
  expected: number,
  base: number,
  head: number,
) {
  const pair = (actual: number): Event[] =>
    Array.from({ length: 2 }, () => ({
      kind: 'assertion',
      call: { target: 'src/pricing.ts#quantityTotal', args: [10], expected },
      expected,
      actual,
      outcome: actual === expected ? 'pass' : 'mismatch',
    }));
  return {
    ...test,
    id: 'conflict/ten',
    path: 'scenarios/conflict.test.ts',
    after: test.after.replace('90000', String(expected)),
    base: pair(base),
    head: pair(head),
  };
}
it.each([
  [100000, 100000, 100000, true],
  [100000, 100000, 100000, false],
  [90000, 100000, 100000, false],
  [100000, 90000, 90000, false],
] as const)(
  'checks the entire operation before attribution (oracle %i, base %i, head %i, referenced %s)',
  (expected, base, head, referenced) => {
    const { input, test, claim } = fixture();
    input.tests.push(secondTen(test, expected, base, head));
    if (referenced) claim.refs.push('conflict/ten');
    const report = stipulated(input);
    expect(report.assessment.decisions[0]).toMatchObject({
      verdict: 'Unproven',
      status: 'inconclusive',
      links: ['boundary/ten', 'conflict/ten'],
      evidenceIds: report.assessment.evidence.map((e) => e.id),
    });
    expect(report.assessment.overall.status).toBe('partial');
    expect(replay(JSON.stringify(report))).toEqual(report);
  },
);
it.each(['fix', 'feature'] as const)(
  'uses the archived ten-unit result against a different %s prediction',
  (type) => {
    const { claim, input, decision } = fixture();
    claim.type = type;
    claim.examples = [
      { target: 'src/pricing.ts#quantityTotal', args: [10], expected: 80000 },
    ];
    claim.excerpt = input.declarations.title = 'Ten units cost 80000 paise.';
    claim.end = claim.excerpt.length;
    expect(decision()).toMatchObject({
      verdict: 'Contradicted',
      reason: 'head-mismatch',
      links: ['boundary/ten'],
    });
  },
);
it('accepts agreement across different assertions and isolates excluded or unrelated peers', () => {
  const { test, input, decision } = fixture();
  const peer = secondTen(test, 100000, 100000, 90000);
  input.tests.push(peer);
  expect(decision()?.verdict).toBe('Proven');
  const conflicting = secondTen(test, 100000, 100000, 100000);
  for (const extra of [
    { ...conflicting, head: [] },
    { ...conflicting, head: failed('skip') },
    { ...conflicting, head: test.head },
    { ...conflicting, after: 'unsupported' },
  ]) {
    input.tests[1] = extra;
    expect(decision()?.verdict).toBe('Proven');
  }
});
it('evaluates an independent example when another operation conflicts', () => {
  const { input, claim, test, decision } = fixture();
  const eleven = fromReceipt(
    JSON.parse(readFileSync('evidence/p3/already-green/receipt.json', 'utf8')),
  ).tests[0];
  if (!eleven) throw new Error('MISSING_FIXTURE');
  claim.type = 'feature';
  claim.examples.push({
    target: 'src/pricing.ts#quantityTotal',
    args: [11],
    expected: 99000,
  });
  claim.refs.push(eleven.id);
  input.tests.push(secondTen(test, 100000, 100000, 100000), {
    ...eleven,
    path: 'scenarios/eleven.test.ts',
  });
  expect(decision()).toMatchObject({ verdict: 'Weak', status: 'inconclusive' });
  claim.examples.shift();
  expect(decision()).toMatchObject({ verdict: 'Proven', links: [eleven.id] });
});
it('separates a failing oracle from the result the author predicted', () => {
  const { input, claim, test, decision } = fixture();
  input.tests = [{ ...secondTen(test, 100000, 100000, 90000), id: test.id }];
  for (const type of ['feature', 'fix', 'detection'] as const) {
    claim.type = type;
    expect(decision()?.verdict).toBe('Unproven');
  }
  claim.type = 'refactor';
  expect(decision()?.verdict).toBe('Contradicted');
  claim.type = 'named-tests';
  claim.examples = [];
  expect(decision()?.verdict).toBe('Contradicted');
  claim.type = 'unsupported';
  expect(decision()?.status).toBe('not applicable');
});
it('separates different targets with the same numeric argument and return', () => {
  const { input, test, decision } = fixture();
  const peer = secondTen(test, 100000, 100000, 100000);
  peer.after = peer.after
    .replaceAll('quantityTotal', 'combinedTotal')
    .replace('pricing.ts', 'policies.ts');
  for (const e of [...peer.base, ...peer.head]) {
    if (e.kind === 'assertion')
      e.call = {
        target: 'src/policies.ts#combinedTotal',
        args: [10],
        expected: 100000,
      };
  }
  input.tests.push(peer);
  const report = assessClaims(input);
  expect(report.checks[1]?.head).toBe('pass');
  expect(decision()).toMatchObject({
    verdict: 'Proven',
    links: ['boundary/ten'],
  });
});
it('retains a stable head-only decision when the conflict is confined to base', () => {
  const { input, test, claim, decision } = fixture();
  input.tests.push(secondTen(test, 100000, 90000, 90000));
  claim.type = 'feature';
  expect(decision()?.verdict).toBe('Proven');
  claim.type = 'fix';
  if (!claim.examples[0]) throw new Error('MISSING_EXAMPLE');
  claim.examples[0].expected = 80000;
  expect(decision()?.verdict).toBe('Contradicted');
});
it('keeps an independently proven example partial when its optional control conflicts', () => {
  const { input, test, claim, decision } = fixture();
  claim.controls.push({
    target: 'src/pricing.ts#quantityTotal',
    args: [11],
    expected: 99000,
  });
  const control = fromReceipt(
    JSON.parse(readFileSync('evidence/p3/already-green/receipt.json', 'utf8')),
  ).tests[0];
  if (!control) throw new Error('MISSING_CONTROL');
  const other = {
    ...control,
    id: 'other/eleven',
    path: 'scenarios/other.test.ts',
    head: control.head.map((e) =>
      e.kind === 'assertion'
        ? { ...e, actual: 1, outcome: 'mismatch' as const }
        : e,
    ),
  };
  input.tests = [
    test,
    { ...control, path: 'scenarios/control.test.ts' },
    other,
  ];
  claim.refs.push(control.id);
  expect(decision()).toMatchObject({
    verdict: 'Proven',
    status: 'inconclusive',
    reason: 'conflicting-control',
  });
  expect(assessClaims(input).overall.status).toBe('partial');
});
it('does not transfer historical support to altered arguments, target, profile or other cases', () => {
  const { claim, decision, test, input } = fixture();
  claim.type = 'detection';
  claim.examples = [
    { target: 'src/pricing.ts#quantityTotal', args: [11], expected: 99000 },
  ];
  expect(decision()).toMatchObject({ verdict: 'Unproven', evidenceIds: [] });
  claim.examples = [
    { target: 'src/policies.ts#combinedTotal', args: [10], expected: 90000 },
  ];
  expect(decision()).toMatchObject({ verdict: 'Unproven', links: [] });
  claim.examples = [
    { target: 'src/pricing.ts#quantityTotal', args: [10], expected: 90000 },
  ];
  claim.refs = ['other/case'];
  expect(decision()).toMatchObject({ verdict: 'Unproven', links: [] });
  claim.refs = [test.id];
  test.baseDigest = 'f'.repeat(64);
  expect(decision()).toMatchObject({
    verdict: 'Unproven',
    reason: 'unconfirmed-base',
  });
  delete test.baseDigest;
  test.defectiveBase = true;
  expect(decision()).toMatchObject({
    verdict: 'Unproven',
    reason: 'unconfirmed-base',
  });
  expect(() =>
    assessClaims({ ...input, tests: [{ ...test, history: 'affected' }] }),
  ).toThrow();
});
it('withholds detection when an unreferenced peer conflicts or an attempt is flaky', () => {
  const { claim, decision, test, input } = fixture();
  claim.type = 'detection';
  input.tests.push({
    ...test,
    id: 'another/ten',
    path: 'scenarios/another.test.ts',
    base: test.head,
  });
  expect(decision()).toMatchObject({
    verdict: 'Unproven',
    reason: 'conflicting-results',
  });
  input.tests.pop();
  test.head = test.head.slice(0, 1).concat(test.base.slice(0, 1));
  expect(decision()).toMatchObject({ verdict: 'Unproven', reason: 'flaky' });
});
