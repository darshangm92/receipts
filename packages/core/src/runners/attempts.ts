import { history } from '../evidence/history.ts';
import { hash } from '../contracts/records.ts';
import { z } from 'zod';
import { amount, caseId, Example, key, unique } from '../claims/explicit.ts';
import { discover, type Site } from '../evidence/discover.ts';

export const Failure = z.enum([
  'compile',
  'import',
  'dependency',
  'missing-api',
  'setup',
  'collection',
  'configuration',
  'crash',
  'timeout',
  'environment',
  'skip',
  'unexpected-id',
  'zero-tests',
  'cancelled',
]);
const Event = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('error'), failure: Failure }),
  z.strictObject({
    kind: z.literal('assertion'),
    call: Example.nullable(),
    actual: amount,
    expected: amount,
    outcome: z.enum(['pass', 'mismatch']),
  }),
]);
export type Event = z.infer<typeof Event>;
const runs = z.array(Event).max(2);
const file = z.string().max(4096);
const Test = z.strictObject({
  id: caseId,
  path: z.string().regex(/^scenarios\/[a-z][a-z0-9-]{0,49}\.test\.ts$/),
  title: key,
  before: file.nullable(),
  after: file,
  // Attempt slots are ordered. No synthesis of missing attempts.
  base: runs,
  head: runs,
  // Older stipulated records include this flag. It grants no authority.
  defectiveBase: z.boolean().optional(),
  baseDigest: hash.optional(),
});
export type Test = z.infer<typeof Test>;
export const Suite = z
  .array(Test)
  .max(16)
  .refine(
    (tests) =>
      unique(tests.map((t) => t.id)) && unique(tests.map((t) => t.path)),
    'AMBIGUOUS_CASE',
  );

function valid(site: Site, event: Event) {
  if (event.kind === 'error') return true;
  if (site.unrelated) return false;
  if ((event.actual === event.expected) !== (event.outcome === 'pass'))
    return false;
  if (site.example)
    return (
      event.expected === site.example.expected &&
      JSON.stringify(event.call) === JSON.stringify(site.example)
    );
  return (
    event.call === null &&
    event.expected === site.expected &&
    event.actual === site.literal
  );
}

export function classifyAttempts(site: Site, events: Event[]) {
  const [first, second] = events;
  if (!first || !second) return 'missing' as const;
  if (!valid(site, first) || !valid(site, second)) return 'invalid' as const;
  if (JSON.stringify(first) !== JSON.stringify(second)) return 'flaky' as const;
  if (first.kind === 'error')
    return first.failure === 'crash'
      ? ('infrastructure' as const)
      : first.failure;
  return first.outcome;
}
export type Outcome = ReturnType<typeof classifyAttempts>;
export function evidence(test: Test) {
  return (['base', 'head'] as const).flatMap((side) =>
    test[side].map((event, index) => ({
      id: test.id + '/' + side + '-' + (index + 1),
      caseId: test.id,
      side,
      attempt: index + 1,
      event,
    })),
  );
}
export function observe(test: Test) {
  const site = discover(test.before, test.after, test.title);
  if (!site) return;
  const actual = (rows: Event[]) =>
    rows[0]?.kind === 'assertion' ? rows[0].actual : null;
  const varied = ([first, second]: Event[]) =>
    first?.kind === 'assertion' &&
    second?.kind === 'assertion' &&
    first.actual !== second.actual;
  return {
    variedReturns: { base: varied(test.base), head: varied(test.head) },
    baseValue: actual(test.base),
    headValue: actual(test.head),
    id: test.id,
    path: test.path,
    site,
    history: history(test.baseDigest, site.example, actual(test.base)),
    base: classifyAttempts(site, test.base),
    head: classifyAttempts(site, test.head),
    evidenceIds: evidence(test).map((row) => row.id),
  };
}
export type Observation = NonNullable<ReturnType<typeof observe>>;
