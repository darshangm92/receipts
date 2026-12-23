import { z } from 'zod';

export const Scenario = z.enum(['boundary', 'already-green']);
export type Scenario = z.infer<typeof Scenario>;
export const Request = z.strictObject({
  version: z.literal(1),
  scenario: Scenario,
});
export const sha = z.string().regex(/^[a-f0-9]{40}$/);
export const hash = z.string().regex(/^[a-f0-9]{64}$/);
export const selected = 'scenarios/selected.test.ts';
export const target = 'src/pricing.ts#quantityTotal';
const id = z.string().regex(/^[a-z0-9-]{1,40}$/);
const caseId = z.string().regex(/^[a-z-]{1,30}\/[a-z]{1,20}$/);
const amount = z.int().nonnegative();
const version = z.literal(1);

export const Claim = z
  .strictObject({
    version,
    id,
    source: z.literal('title'),
    excerpt: z.string().regex(/^[a-zA-Z0-9 .-]{1,120}$/),
    start: z.literal(0),
    end: z.int().positive(),
    type: z.enum(['fix', 'detection']),
    testable: z.literal(true),
    target: z.literal(target),
    input: z.int().positive(),
    expected: amount,
    caseId,
    title: Scenario,
    path: z.literal(selected),
    requires: z.tuple([z.literal('regression')]),
    extraction: z.literal('explicit'),
  })
  .refine((c) => c.end === c.excerpt.length, 'SOURCE_SPAN');
export type Claim = z.infer<typeof Claim>;

export const Observation = z
  .strictObject({
    version,
    id,
    kind: z.literal('direct-assertion'),
    revision: z.enum(['base', 'head']),
    commit: sha,
    caseId,
    attempt: z.union([z.literal(1), z.literal(2)]),
    target: z.literal(target),
    input: z.int().positive(),
    expected: amount,
    actual: amount,
    outcome: z.enum(['pass', 'mismatch']),
    failure: z.enum(['none', 'assertion']),
    location: z.literal(selected + ':5'),
    durationMs: z.number().nonnegative().max(30000),
    artifact: z.literal('receipt.json'),
  })
  .refine(
    (o) =>
      (o.actual === o.expected) === (o.outcome === 'pass') &&
      (o.failure === 'none') === (o.outcome === 'pass'),
    'INCONSISTENT_ASSERTION',
  );
export type Observation = z.infer<typeof Observation>;

export const Check = z.strictObject({
  version,
  id,
  claimIds: z.tuple([id]),
  collector: z.literal('vitest-direct-v1'),
  status: z.enum([
    'completed',
    'unavailable',
    'inconclusive',
    'not applicable',
    'not run',
  ]),
  evidenceIds: z.array(id).max(4),
  exclusions: z.array(id).max(4),
  reason: id,
});
export const Decision = z.strictObject({
  version,
  claimId: id,
  rule: z.literal('direct-regression'),
  ruleVersion: z.literal('1.0.0'),
  verdict: z.enum(['Proven', 'Contradicted', 'Weak', 'Unproven']),
  evidenceIds: z.array(id).max(4),
  limitations: z.literal('Two attempts per side cannot exclude all flakes.'),
  rationale: id,
  nextAction: z.enum([
    'Keep the boundary test.',
    'Test the defective input.',
    'Investigate the comparison.',
  ]),
});
export type Decision = z.infer<typeof Decision>;

export const Selection = z.strictObject({
  version,
  path: z.literal(selected),
  blob: sha,
  testSha256: hash,
  production: z.strictObject({ base: hash, head: hash }),
  config: hash,
  manifest: hash,
  lockfile: hash,
  verifiedRuns: z.literal(4),
  overlay: z.tuple([z.literal(selected)]),
});
export type Selection = z.infer<typeof Selection>;
export const Revisions = z
  .strictObject({ baseTip: sha, head: sha, mergeBase: sha })
  .refine(
    (r) => r.head !== r.mergeBase && r.baseTip === r.mergeBase,
    'INVALID_FIXTURE_ANCESTRY',
  );
export type Revisions = z.infer<typeof Revisions>;
