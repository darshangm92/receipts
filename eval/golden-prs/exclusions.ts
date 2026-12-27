import { stipulated } from '../../packages/core/src/evidence/replay.ts';
import { simulateFacts, type InputRow, type Premise } from './premises.ts';

export function assessPremise(
  row: InputRow,
  fact: Premise & { excluded: 'ambiguous' | 'stale' | 'unsupported' | 'none' },
) {
  if (fact.excluded === 'none') return simulateFacts(row, fact);
  if (fact.probes.length) throw new Error('EXCLUDED_PROBES');
  const { input } = simulateFacts({ ...row, caseRefs: [] }, fact);
  const claims = input.declarations.claims.map((c) => ({
    ...c,
    refs: row.caseRefs,
  }));
  const unresolved = {
    ...input,
    declarations: { ...input.declarations, claims },
  };
  if (fact.excluded === 'unsupported') return stipulated(unresolved);
  const exclusions = claims.map((c) =>
    fact.excluded === 'ambiguous'
      ? { claimId: c.id, kind: 'ambiguous' }
      : { claimId: c.id, kind: 'stale', caseIds: c.refs },
  );
  return stipulated({ ...unresolved, exclusions });
}
