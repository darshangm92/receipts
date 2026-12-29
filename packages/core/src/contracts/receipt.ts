import { tierOperands } from '../evidence/history.ts';
import { coveragePins } from '../evidence/coverage/pins.ts';
import { z } from 'zod';
import {
  Claim,
  Check,
  Decision,
  Observation,
  Revisions,
  Selection,
  Scenario,
  hash,
} from './records.ts';
import { declaration, pins } from '../evidence/profile.ts';
import { assess } from '../rules/regression.ts';
import { Coverage } from '../evidence/coverage/contract.ts';
import { Mutation } from '../evidence/mutation/contract.ts';

const schema = z.strictObject({
  version: z.literal(1),
  evaluator: z.literal('0.1.0'),
  source: z.literal('local-trusted-fixture'),
  repository: z.literal('mini-cpq'),
  pr: z.null(),
  run: z.uuid(),
  attempt: z.literal(1),
  revisions: Revisions,
  configDigest: hash,
  tools: z.strictObject({
    node: z.string().regex(/^24\.\d+\.\d+$/),
    vitest: z.literal('4.1.12'),
  }),
  selection: Selection,
  extraction: z.strictObject({
    mode: z.literal('explicit'),
    status: z.literal('completed'),
    version: z.literal(1),
    errors: z.tuple([]),
    redactions: z.literal(0),
  }),
  claims: z.tuple([Claim]),
  observations: z.array(Observation).length(4),
  checks: z.tuple([Check]),
  decisions: z.tuple([Decision]),
  overall: z.strictObject({
    total: z.literal(1),
    priority: Decision.shape.verdict,
  }),
  optional: z.strictObject({
    coverage: z.literal('not run'),
    mutation: z.literal('not run'),
  }),
  reproduce: z.strictObject({
    scenario: Scenario,
    attemptsPerSide: z.literal(2),
  }),
});
const blobs = {
  boundary: '1ff13d972b3c617e3da79ae7caea3e0ac38e5660',
  'already-green': 'e9fd4679b414a3bc2398b5238b81985f92c59f0c',
};
const archived = schema.extend({
  reproduce: schema.shape.reproduce.extend({
    demo: z.literal('coverage-gap').optional(),
  }),
  optional: schema.shape.optional.extend({
    coverage: z.union([
      z.literal('not run'),
      Coverage.safeExtend({
        installation: z.literal(coveragePins.archiveInstall),
      }),
    ]),
  }),
});
const extended = schema.extend({
  reproduce: schema.shape.reproduce.extend({
    demo: z.enum(['coverage-gap', 'surviving-mutant']).optional(),
  }),
  optional: z.strictObject({
    coverage: z.union([z.literal('not run'), Coverage]),
    mutation: z.union([z.literal('not run'), Mutation]),
  }),
});
export const Receipt = extended.refine((r) => {
  try {
    const name = r.reproduce.scenario;
    const claim = declaration(name);
    // A coherent assertion can still be impossible on these immutable
    // programs. Both reviewed heads agree on the selected inputs.
    const price = tierOperands(claim.input);
    if (
      !price ||
      claim.expected !== price.expected ||
      r.observations.some(
        (o) =>
          o.actual !== (o.revision === 'base' ? price.base : price.expected),
      )
    )
      return false;
    const { decision, check } = assess(
      claim,
      r.revisions,
      r.observations,
      r.selection.production.base,
    );
    const s = r.selection;
    const coverage = r.optional.coverage;
    const mutation = r.optional.mutation;
    if (
      (coverage !== 'not run') !== Boolean(r.reproduce.demo) ||
      (mutation !== 'not run') !== (r.reproduce.demo === 'surviving-mutant')
    )
      return false;
    if (
      mutation !== 'not run' &&
      (coverage === 'not run' ||
        coverage.installation !== mutation.installation ||
        mutation.head !== r.revisions.head ||
        mutation.mergeBase !== r.revisions.mergeBase ||
        mutation.blob !== s.blob ||
        mutation.claimId !== claim.id)
    )
      return false;
    if (
      coverage !== 'not run' &&
      (name !== 'boundary' ||
        coverage.head !== r.revisions.head ||
        coverage.mergeBase !== r.revisions.mergeBase ||
        coverage.selected[0].blob !== s.blob ||
        coverage.claimId !== claim.id)
    )
      return false;
    return (
      s.blob === blobs[name] &&
      s.testSha256 === pins[name] &&
      s.production.base === pins.base &&
      s.production.head ===
        (coverage === 'not run' ? pins.head : coveragePins.gap) &&
      s.config === pins.config &&
      s.manifest === pins.manifest &&
      s.lockfile === pins.lockfile &&
      r.configDigest === s.config &&
      JSON.stringify(r.claims[0]) === JSON.stringify(claim) &&
      JSON.stringify(r.decisions[0]) === JSON.stringify(decision) &&
      JSON.stringify(r.checks[0]) === JSON.stringify(check) &&
      r.overall.priority === decision.verdict
    );
  } catch {
    return false;
  }
}, 'BROKEN_EVIDENCE_LINK');
export type Receipt = z.infer<typeof Receipt>;
export function parseReceipt(text: string): Receipt {
  if (new TextEncoder().encode(text).length > 1048576)
    throw new Error('RECEIPT_TOO_LARGE');
  return Receipt.parse(JSON.parse(text));
}
// The published P3 structural contract remains independently reproducible.
export const jsonSchema = () => z.toJSONSchema(schema);
export const coverageSchema = () => z.toJSONSchema(archived);
export const mutationSchema = () => z.toJSONSchema(Receipt);
