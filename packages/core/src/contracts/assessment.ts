import { z } from 'zod';
import { Explicit } from '../claims/explicit.ts';
import { evidence, observe, Suite } from '../runners/attempts.ts';
import { decide, summarize } from '../rules/attribution.ts';

export const AssessmentInput = z.strictObject({
  version: z.literal(1),
  declarations: Explicit,
  tests: Suite,
});
export function assessClaims(raw: unknown) {
  const { declarations, tests } = AssessmentInput.parse(raw);
  const observations = tests.flatMap((test) => observe(test) ?? []);
  const decisions = declarations.claims.map((c) => decide(c, observations));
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
