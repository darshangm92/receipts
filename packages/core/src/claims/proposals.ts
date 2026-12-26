import { createHash } from 'node:crypto';
import { z } from 'zod';
import {
  amount,
  caseId,
  Example,
  Explicit,
  unique,
  type Atomic,
} from './explicit.ts';

export const Source = z.strictObject({
  version: z.literal(1),
  title: Explicit.shape.title,
  body: Explicit.shape.body,
});
export type Source = z.infer<typeof Source>;

// Structured Outputs accepts homogeneous arrays. Validate the exact tuple locally.
const WireExample = z.strictObject({
  target: z.enum(Example.options.map((o) => o.shape.target.value)),
  args: z
    .array(z.union([amount, z.boolean()]))
    .min(1)
    .max(2),
  expected: amount,
});
const Proposal = z.strictObject({
  source: z.enum(['title', 'body']),
  start: amount,
  end: amount,
  excerpt: z.string().min(1).max(240),
  type: z.enum(['fix', 'feature', 'refactor', 'detection', 'named-tests']),
  ref: caseId,
  example: WireExample.nullable(),
});
export const Proposals = z.strictObject({
  version: z.literal(1),
  claims: z.array(Proposal).max(16),
});
type Proposal = z.infer<typeof Proposal>;
export const proposalSchema = () =>
  z.toJSONSchema(Proposals, {
    target: 'draft-7',
    override({ jsonSchema }) {
      // Use the Structured Outputs enum keyword for the single allowed version.
      if (jsonSchema.const === 1) {
        delete jsonSchema.const;
        jsonSchema.enum = [1];
      }
    },
  });

export function sourceDigest(source: Source) {
  return createHash('sha256')
    .update(JSON.stringify([source.version, source.title, source.body]))
    .digest('hex');
}

// Only whole lines with independently verifiable semantics can reach the rules.
function sentence({ type, ref, example }: Proposal) {
  if (type === 'named-tests')
    return example === null ? 'Test ' + ref + ' passes.' : null;
  if (!example) return null;
  const call =
    example.target.split('#')[1] + '(' + example.args.join(', ') + ')';
  if (type === 'detection')
    return (
      'Test ' +
      ref +
      ' detects the old defect for ' +
      call +
      ' with expected ' +
      example.expected +
      '.'
    );
  const verb = { fix: 'Fix', feature: 'Add', refactor: 'Refactor' }[type];
  if (example.target === 'src/pricing.ts#quantityTotal')
    return (
      verb +
      ' the price for ' +
      example.args[0] +
      ' units to ' +
      example.expected +
      ' paise in test ' +
      ref +
      '.'
    );
  return (
    verb +
    ' ' +
    call +
    ' to return ' +
    example.expected +
    ' in test ' +
    ref +
    '.'
  );
}

function lines(source: Source) {
  const spans = new Set<string>();
  const quoted = new Set<string>();
  for (const field of ['title', 'body'] as const) {
    let fence = '';
    let quote = false;
    for (const match of source[field].matchAll(/([^\r\n]*)(?:\r\n|\r|\n|$)/g)) {
      const line = match[1] ?? '';
      if (!line.trim()) {
        quote = false;
        continue;
      }
      const key = field + ':' + match.index + ':' + (match.index + line.length);
      spans.add(key);
      const marker = /^ {0,3}(`{3,}|~{3,})(.*)$/.exec(line);
      if (fence) {
        quoted.add(key);
        if (marker?.[1]?.startsWith(fence) && !marker[2]?.trim()) fence = '';
      } else if (marker?.[1]) {
        fence = marker[1];
        quoted.add(key);
      } else if (quote || /^ {0,3}>/.test(line)) {
        // An unprefixed line can continue a block quotation until a blank line.
        quote = true;
        quoted.add(key);
      }
    }
  }
  return { pending: spans, quoted };
}

export function reconcile(
  source: Source,
  refs: readonly string[],
  input: unknown,
) {
  const parsed = Proposals.safeParse(input);
  if (!parsed.success) return 'INVALID_SCHEMA' as const;
  const { pending, quoted } = lines(source);
  const claims: Atomic[] = [];
  for (const { ref, example, ...span } of parsed.data.claims) {
    const { start, end, excerpt } = span;
    const key = span.source + ':' + start + ':' + end;
    if (quoted.has(key)) return 'QUOTED_CONTEXT' as const;
    if (
      !pending.delete(key) ||
      source[span.source].slice(start, end) !== excerpt
    )
      return 'INVALID_SPAN' as const;
    const checked = Example.nullable().safeParse(example);
    if (
      !checked.success ||
      sentence({ ref, example: checked.data, ...span }) !== excerpt
    )
      return 'UNVERIFIED_CLAIM' as const;
    if (!refs.includes(ref)) return 'UNKNOWN_CASE' as const;
    claims.push({
      ...span,
      id: 'claim-' + (claims.length + 1),
      refs: [ref],
      examples: checked.data ? [checked.data] : [],
      controls: [],
    });
  }
  if (!claims.length) return 'NO_CLAIMS' as const;
  if (!unique(claims.map((c) => c.excerpt))) return 'DUPLICATE_CLAIM' as const;
  return Explicit.parse({ ...source, claims, complete: pending.size === 0 });
}
