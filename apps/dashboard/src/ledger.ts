import { z } from 'zod';
import {
  Decision,
  hash,
  sha,
  Revisions,
  target,
} from '../../../packages/core/src/contracts/records.ts';

const id = z.string().regex(/^[a-z0-9][a-z0-9-]{0,47}$/);
const key = z
  .string()
  .regex(/^[a-z0-9-]+(?:\/[a-z0-9-]+){0,2}$/)
  .max(120);
const plain = z
  .string()
  .regex(/^[a-zA-Z0-9 ,.'()-]+$/)
  .max(220);
const amount = z.int().nonnegative();
const attempt = z.int().positive().max(100);
const source = z.enum(['local', 'synthetic', 'hosted']);
export const labels = {
  local: 'Local demonstration',
  synthetic: 'Synthetic example',
  hosted: 'Hosted workflow',
};
export const verdicts = Decision.shape.verdict;
// Bind every index to the reviewed build, even if both a record and
// its digest are replaced on the static host.
export const reviewedIndex =
  '6d46aba6ed51e5826fe7de0598eade9a4954e14ed6081073bfc4bf15159ce24e';
const entry = z
  .strictObject({
    id,
    source,
    digest: hash,
    path: z.string().max(130),
  })
  .refine((e) => e.path === e.id + '-' + e.digest + '.json');
export type Entry = z.infer<typeof entry>;
const unique = (values: string[]) => new Set(values).size === values.length;
export const index = z.strictObject({
  version: z.literal(1),
  records: z
    .array(entry)
    .max(32)
    .refine((rows) => unique(rows.map((r) => r.id))),
});
const observation = z.strictObject({
  id: key,
  side: z.enum(['base', 'head']),
  attempt,
  actual: amount,
  outcome: z.enum(['pass', 'mismatch']),
});
const claim = z
  .strictObject({
    id,
    excerpt: z
      .string()
      .regex(/^[a-zA-Z0-9 ,.'()/-]+$/)
      .max(220),
    rule: id,
    ruleVersion: z.string().regex(/^\d{1,4}\.\d{1,4}\.\d{1,4}$/),
    verdict: verdicts,
    reason: id,
    nextAction: plain,
    status: z.enum([
      'completed',
      'inconclusive',
      'unavailable',
      'not applicable',
      'not run',
      'skipped',
    ]),
    caseId: key,
    target: z.literal(target),
    quantity: z.int().positive(),
    expected: amount,
    location: z
      .string()
      .regex(/^scenarios\/[a-z-]{1,32}\.test\.ts:[1-9]\d{0,4}$/),
    evidenceIds: z.array(key).max(8),
    observations: z.array(observation).max(8),
  })
  .refine(
    (c) =>
      unique(c.evidenceIds) &&
      unique(c.observations.map((o) => o.side + o.attempt)) &&
      c.evidenceIds.length === c.observations.length &&
      c.observations.every(
        (o) =>
          c.evidenceIds.includes(o.id) &&
          (o.actual === c.expected) === (o.outcome === 'pass'),
      ) &&
      (c.status !== 'completed' || c.observations.length > 0) &&
      (c.status === 'completed' ||
        c.status === 'inconclusive' ||
        c.observations.length === 0),
  );

const common = {
  version: z.literal(1),
  id,
  originalDigest: hash,
  claims: z.array(claim).min(1).max(16),
  coverage: z.literal('not run'),
  mutation: z.literal('not run'),
};
export const record = z
  .discriminatedUnion('source', [
    z.strictObject({
      ...common,
      source: z.literal('local'),
      run: z.uuid(),
      attempt: z.literal(1),
      revisions: Revisions,
      testDigest: hash,
      scenario: z.enum(['boundary', 'already-green']),
      limitations: plain,
    }),
    z.strictObject({
      ...common,
      source: z.literal('synthetic'),
      scenario: z.literal('mixed'),
    }),
    z.strictObject({
      ...common,
      source: z.literal('hosted'),
      run: z.int().positive(),
      attempt,
      pr: z.int().positive(),
      revisions: z
        .strictObject({ baseTip: sha, head: sha, mergeBase: sha })
        .refine((r) => r.head !== r.mergeBase && r.head !== r.baseTip),
      artifactDigest: hash,
    }),
  ])
  .refine(
    (r) =>
      unique(r.claims.map((c) => c.id)) &&
      unique(r.claims.map((c) => c.caseId)) &&
      unique(r.claims.flatMap((c) => c.observations.map((o) => o.id))) &&
      (r.source === 'hosted' || r.scenario === r.id) &&
      (r.source !== 'local' ||
        (r.claims.length === 1 &&
          r.claims.every(
            (c) =>
              c.id === r.id + '-1' &&
              c.caseId.startsWith(r.id + '/') &&
              c.observations.length === 4 &&
              c.rule === 'direct-regression' &&
              c.location === 'scenarios/selected.test.ts:5' &&
              c.observations.every(
                (o) => o.id === o.side + '-' + o.attempt && o.attempt <= 2,
              ),
          ))) &&
      (r.source !== 'synthetic' ||
        r.claims.every(
          (c) =>
            c.caseId.startsWith('mixed/') &&
            c.observations.every(
              (o) =>
                o.side === 'head' && o.id === c.caseId + '/head-' + o.attempt,
            ),
        )),
  );
export type Receipt = z.infer<typeof record>;
export type Claim = Receipt['claims'][number];

export function filter(
  records: Receipt[],
  query: string,
  provenance: string,
  verdict: string,
) {
  const term = query.trim().toLowerCase();
  return records
    .filter((r) => !provenance || r.source === provenance)
    .flatMap((receipt) =>
      receipt.claims
        .filter(
          (c) =>
            (!verdict || c.verdict === verdict) &&
            [
              receipt.id,
              c.id,
              c.caseId,
              c.excerpt,
              c.rule,
              c.target,
              String(c.quantity),
            ].some((value) => value.toLowerCase().includes(term)),
        )
        .map((claim) => ({ receipt, claim })),
    );
}
export function matches(records: Receipt[], quantity: number) {
  return filter(records, '', '', '').filter(
    ({ receipt, claim }) =>
      receipt.source !== 'synthetic' && claim.quantity === quantity,
  );
}
