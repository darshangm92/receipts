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
export const Receipt = schema.refine((r) => {
  try {
    const name = r.reproduce.scenario;
    const claim = declaration(name);
    const { decision, check } = assess(claim, r.revisions, r.observations);
    const s = r.selection;
    return (
      s.blob === blobs[name] &&
      s.testSha256 === pins[name] &&
      s.production.base === pins.base &&
      s.production.head === pins.head &&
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
export const jsonSchema = () => z.toJSONSchema(Receipt);
