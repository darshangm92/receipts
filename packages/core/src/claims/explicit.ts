import { z } from 'zod';

export const key = z.string().regex(/^[a-z][a-z0-9-]{0,39}$/);
export const caseId = z
  .string()
  .regex(/^[a-z][a-z0-9-]{0,39}\/[a-z][a-z0-9-]{0,39}$/);
export const amount = z.int().nonnegative();
export const Example = z.discriminatedUnion('target', [
  z.strictObject({
    target: z.literal('src/pricing.ts#quantityTotal'),
    args: z.tuple([z.int().positive()]),
    expected: amount,
  }),
  z.strictObject({
    target: z.literal('src/policies.ts#bundleDiscount'),
    args: z.tuple([z.boolean(), z.boolean()]),
    expected: amount,
  }),
  z.strictObject({
    target: z.literal('src/policies.ts#combinedTotal'),
    args: z.tuple([amount]),
    expected: amount,
  }),
  z.strictObject({
    target: z.literal('src/policies.ts#roundedTotal'),
    args: z.tuple([z.int().positive(), amount]),
    expected: amount,
  }),
]);
export type Example = z.infer<typeof Example>;
export const claimType = z.enum([
  'fix',
  'detection',
  'feature',
  'refactor',
  'named-tests',
  'documentation',
  'unsupported',
]);
export const unique = (values: readonly string[]) =>
  new Set(values).size === values.length;
export const operation = (example: Example) =>
  example.target + JSON.stringify(example.args);
const Atomic = z
  .strictObject({
    id: key,
    type: claimType,
    source: z.enum(['title', 'body']),
    start: amount,
    end: amount,
    excerpt: z
      .string()
      .min(1)
      .max(240)
      .regex(/[a-zA-Z0-9]/)
      .regex(/^[a-zA-Z0-9 .,'()/-]+$/),
    refs: z.array(caseId).max(16).refine(unique),
    examples: z.array(Example).max(12),
    // Explicitly related controls can establish partial support only.
    controls: z.array(Example).max(4),
  })
  .refine((c) => {
    const bounded = ['fix', 'detection', 'feature', 'refactor'].includes(
      c.type,
    );
    return (
      (bounded || !c.examples.length) &&
      (!c.controls.length ||
        (c.type === 'fix' &&
          c.controls.every((x) =>
            c.examples.some((e) => e.target === x.target),
          ))) &&
      unique([...c.examples, ...c.controls].map(operation))
    );
  }, 'INVALID_SCOPE');
export type Atomic = z.infer<typeof Atomic>;

export const Explicit = z
  .strictObject({
    version: z.literal(1),
    title: z.string().max(256),
    body: z.string().max(8192),
    complete: z.boolean(),
    claims: z.array(Atomic).max(16),
  })
  .refine(
    (input) =>
      unique(input.claims.map((c) => c.id)) &&
      input.claims.every(
        (c, i) =>
          c.end === c.start + c.excerpt.length &&
          input[c.source].slice(c.start, c.end) === c.excerpt &&
          !input.claims
            .slice(0, i)
            .some(
              (prev) =>
                prev.source === c.source &&
                prev.start < c.end &&
                c.start < prev.end,
            ),
      ),
    'AMBIGUOUS_ID_OR_SOURCE',
  );

export function parseClaims(input: unknown) {
  const { claims, complete } = Explicit.parse(input);
  return { claims, complete };
}
