import { history } from '../evidence/history.ts';
import {
  Claim,
  Decision,
  Observation,
  Revisions,
  Check,
} from '../contracts/records.ts';

export function assess(
  claim: Claim,
  refs: Revisions,
  observations: readonly Observation[],
  baseDigest?: string,
) {
  Claim.parse(claim);
  Revisions.parse(refs);
  if (observations.length !== 4) throw new Error('INCOMPLETE_RUN');
  const rows = observations.map((raw, index) => {
    const row = Observation.parse(raw);
    const side = index < 2 ? 'base' : 'head';
    const attempt = 1 + (index % 2);
    if (
      row.revision !== side ||
      row.attempt !== attempt ||
      row.id !== side + '-' + attempt ||
      row.commit !== (side === 'base' ? refs.mergeBase : refs.head) ||
      row.caseId !== claim.caseId ||
      row.target !== claim.target ||
      row.input !== claim.input ||
      row.expected !== claim.expected
    )
      throw new Error('INCOMPARABLE_RUN');
    return row;
  });
  const [base, repeat, head, again] = rows;
  if (!base || !repeat || !head || !again) throw new Error('INCOMPLETE_RUN');
  const stable = base.actual === repeat.actual && head.actual === again.actual;
  const evidenceIds = rows.map((o) => o.id);
  function decide(
    verdict: Decision['verdict'],
    rationale: string,
    nextAction: Decision['nextAction'],
  ) {
    return Decision.parse({
      version: 1,
      claimId: claim.id,
      rule: 'direct-regression',
      ruleVersion: '1.0.0',
      verdict,
      evidenceIds,
      limitations: 'Two attempts per side cannot exclude all flakes.',
      rationale,
      nextAction,
    });
  }
  const relation = history(
    baseDigest,
    { target: claim.target, args: [claim.input], expected: claim.expected },
    base.actual,
  );
  let decision: Decision;
  if (!stable)
    decision = decide(
      'Unproven',
      'inconsistent-repeats',
      'Investigate the comparison.',
    );
  else if (claim.type === 'fix' && head.outcome === 'mismatch')
    decision = decide(
      'Contradicted',
      'head-mismatch',
      'Investigate the comparison.',
    );
  else if (
    claim.type === 'detection' &&
    relation !== 'affected' &&
    relation !== 'unaffected'
  )
    decision = decide('Unproven', relation, 'Investigate the comparison.');
  else if (claim.type === 'detection' && base.outcome === 'pass')
    decision = decide(
      'Contradicted',
      'base-already-green',
      'Test the defective input.',
    );
  else if (head.outcome !== 'pass')
    decision = decide('Unproven', 'head-failed', 'Investigate the comparison.');
  else if (base.outcome === 'mismatch')
    decision = decide(
      'Proven',
      'base-mismatch-head-pass',
      'Keep the boundary test.',
    );
  else
    decision = decide(
      'Weak',
      'base-already-green',
      'Test the defective input.',
    );
  const check = Check.parse({
    version: 1,
    id: 'regression',
    claimIds: [claim.id],
    collector: 'vitest-direct-v1',
    status: stable ? 'completed' : 'inconclusive',
    evidenceIds,
    exclusions: [],
    reason: decision.rationale,
  });
  return { decision, check };
}
