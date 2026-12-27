import { z } from 'zod';
import { caseId, Explicit, key, unique } from '../claims/explicit.ts';
import { evidence, observe, Suite } from '../runners/attempts.ts';
import { decide, summarize } from '../rules/attribution.ts';

const Exclusion = z.discriminatedUnion('kind', [
  z.strictObject({ claimId: key, kind: z.literal('ambiguous') }),
  z.strictObject({
    claimId: key,
    kind: z.literal('stale'),
    caseIds: z.array(caseId).min(1).max(16).refine(unique),
  }),
]);
export type Exclusion = z.infer<typeof Exclusion>;
export const AssessmentInput = z
  .strictObject({
    version: z.literal(1),
    declarations: Explicit,
    tests: Suite,
    exclusions: z.array(Exclusion).max(16).optional(),
  })
  .refine(
    ({ exclusions = [], declarations, tests }) =>
      unique(exclusions.map((e) => e.claimId)) &&
      exclusions.every((e) => {
        const claim = declarations.claims.find((c) => c.id === e.claimId);
        if (
          !claim ||
          claim.type === 'unsupported' ||
          claim.type === 'documentation'
        )
          return false;
        if (e.kind === 'ambiguous')
          return claim.type === 'named-tests' && claim.refs.length === 0;
        return (
          claim.refs.length === e.caseIds.length &&
          e.caseIds.every(
            (id) => claim.refs.includes(id) && !tests.some((t) => t.id === id),
          )
        );
      }),
    'INCONSISTENT_EXCLUSION',
  );
export function assessClaims(raw: unknown) {
  const { declarations, tests, exclusions } = AssessmentInput.parse(raw);
  const observations = tests.flatMap((test) => observe(test) ?? []);
  const decisions = declarations.claims.map((c) =>
    decide(
      c,
      observations,
      exclusions?.find((e) => e.claimId === c.id),
    ),
  );
  return {
    version: 1,
    extraction: { mode: 'explicit', complete: declarations.complete },
    evidence: tests.flatMap(evidence),
    checks: observations.map(({ id, path, site, base, head, evidenceIds }) => ({
      id,
      path,
      site,
      base,
      head,
      evidenceIds,
    })),
    excluded: tests
      .filter((t) => !observations.some((o) => o.id === t.id))
      .map((t) => t.id),
    decisions,
    overall: summarize(decisions, declarations.complete),
    optional: { coverage: 'not run', mutation: 'not run' },
  };
}
export type Assessment = ReturnType<typeof assessClaims>;
