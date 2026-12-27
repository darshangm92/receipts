import { expect, it } from 'vitest';
import { assessClaims } from '../../packages/core/src/contracts/assessment.ts';
import { replay, stipulated } from '../../packages/core/src/evidence/replay.ts';
import { advisory } from '../../packages/core/src/render/advisory.ts';
import { simulateFacts } from '../../eval/golden-prs/premises.ts';
import { assessPremise } from '../../eval/golden-prs/exclusions.ts';

const id = 'suite/check';
function named(refs: string[] = [id]) {
  const receipt = simulateFacts(
    {
      id: 'suite',
      caseRefs: [id],
      claims: [
        {
          id: 'named',
          type: 'named-tests',
          text: 'The selected check passed.',
        },
      ],
    },
    { examples: [[]], probes: [['literal', null, 'skip']] },
  );
  const claim = receipt.input.declarations.claims[0];
  if (!claim) throw new Error('MISSING_FIXTURE');
  claim.refs = refs;
  return receipt.input;
}
it('reports a skipped named check without changing the runner event or credit', () => {
  const input = named(),
    report = assessClaims(input);
  expect(report.decisions[0]).toMatchObject({
    reason: 'skipped',
    status: 'inconclusive',
    verdict: 'Unproven',
    links: [id],
  });
  expect(report.checks[0]?.head).toBe('skip');
  expect(report.evidence.map((row) => row.event)).toEqual(
    Array(2).fill({ kind: 'error', failure: 'skip' }),
  );
});
it('preserves partial-skip when another named check passes', () => {
  const input = named([id, 'suite/peer']),
    first = input.tests[0];
  if (!first) throw new Error('MISSING_FIXTURE');
  const event = {
    kind: 'assertion' as const,
    call: null,
    expected: 90000,
    actual: 90000,
    outcome: 'pass' as const,
  };
  input.tests.push({
    ...first,
    id: 'suite/peer',
    path: 'scenarios/peer.test.ts',
    head: [event, event],
  });
  expect(assessClaims(input).decisions[0]).toMatchObject({
    verdict: 'Weak',
    reason: 'partial-skip',
  });
});
it('carries explicit ambiguity through replay without selecting a candidate', () => {
  const input = { ...named([]), tests: [] };
  expect(assessClaims(input).decisions[0]?.reason).toBe('no-eligible-case');
  const receipt = stipulated({
    ...input,
    exclusions: [{ claimId: 'named', kind: 'ambiguous' }],
  });
  expect(replay(JSON.stringify(receipt)).assessment.decisions[0]).toMatchObject(
    { verdict: 'Unproven', reason: 'ambiguous-id', links: [], evidenceIds: [] },
  );
});
it('retains a stale case as a diagnostic link and credits zero attempts', () => {
  const input = {
    ...named(),
    tests: [],
    exclusions: [{ claimId: 'named', kind: 'stale', caseIds: [id] }],
  };
  const receipt = stipulated(input);
  const { assessment } = replay(JSON.stringify(receipt));
  expect(assessment.decisions[0]).toMatchObject({
    reason: 'stale-evidence',
    verdict: 'Unproven',
    links: [id],
    excluded: [id],
    evidenceIds: [],
  });
  expect(assessment.evidence).toEqual([]);
  expect(assessment.checks).toEqual([]);
  expect(advisory(assessment, 'stipulated')).toContain(
    'suite/check (stale evidence)',
  );
});
it.each(['ambiguous', 'stale', 'unsupported'] as const)(
  'propagates the %s exclusion from a premise without fabricating attempts',
  (kind) => {
    const row = {
      id: 'example',
      caseRefs: kind === 'ambiguous' ? [] : [id],
      claims: [{ id: 'claim', type: 'named-tests', text: 'The check passed.' }],
    };
    const fact = { examples: [[]], probes: [], excluded: kind };
    const r = assessPremise(row, fact);
    expect(r.assessment.decisions[0]).toMatchObject({
      reason: {
        ambiguous: 'ambiguous-id',
        stale: 'stale-evidence',
        unsupported: 'no-eligible-case',
      }[kind],
      links: kind === 'stale' ? [id] : [],
      evidenceIds: [],
    });
    expect(r.input.tests).toHaveLength(0);
    expect(() =>
      assessPremise(row, { ...fact, probes: [['literal', null, 'timeout']] }),
    ).toThrow('EXCLUDED_PROBES');
  },
);
it('keeps an exclusion local to its claim and respects independent fresh evidence', () => {
  const input = named(),
    first = input.declarations.claims[0];
  if (!first) throw new Error('MISSING_FIXTURE');
  const body = input.declarations.body,
    extra = 'The other check passed.';
  const current = {
    ...input,
    declarations: {
      ...input.declarations,
      body: body + extra,
      claims: [
        first,
        {
          ...first,
          id: 'other',
          excerpt: extra,
          start: body.length,
          end: body.length + extra.length,
          refs: ['suite/old'],
        },
      ],
    },
    exclusions: [{ claimId: 'other', kind: 'stale', caseIds: ['suite/old'] }],
  };
  expect(
    assessClaims(current).decisions.map((d) => [d.reason, d.links]),
  ).toEqual([
    ['skipped', [id]],
    ['stale-evidence', ['suite/old']],
  ]);
});
it.each([
  { claimId: 'unknown', kind: 'ambiguous' },
  { claimId: 'named', kind: 'ambiguous' },
  { claimId: 'named', kind: 'stale', caseIds: [] },
  { claimId: 'named', kind: 'stale', caseIds: ['unrelated/id'] },
  { claimId: 'named', kind: 'stale', caseIds: [id, id] },
  { claimId: 'named', kind: 'stale', caseIds: [id], verdict: 'Proven' },
])('rejects invalid exclusion %j', (exclusion) => {
  expect(() =>
    assessClaims({ ...named(), tests: [], exclusions: [exclusion] }),
  ).toThrow();
});
it('rejects a stale marker alongside current attempts and rejects duplicate claim exclusions', () => {
  const stale = { claimId: 'named', kind: 'stale', caseIds: [id] };
  expect(() => assessClaims({ ...named(), exclusions: [stale] })).toThrow();
  expect(() =>
    assessClaims({ ...named(), tests: [], exclusions: [stale, stale] }),
  ).toThrow();
});
it('replays the exact historical skip spelling and rejects forged historical decisions', () => {
  const receipt = stipulated(named());
  const d = receipt.assessment.decisions[0];
  if (!d) throw new Error('MISSING_FIXTURE');
  d.reason = 'skip';
  d.ruleVersion = '1.0.0';
  expect(replay(JSON.stringify(receipt)).assessment).toEqual(
    receipt.assessment,
  );
  d.evidenceIds = [];
  expect(() => replay(JSON.stringify(receipt))).toThrow('ASSESSMENT_DRIFT');
});
