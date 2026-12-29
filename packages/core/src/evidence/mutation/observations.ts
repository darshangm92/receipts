import { z } from 'zod';
import { hash } from '../../contracts/records.ts';
import {
  freight,
  pricing,
  groups,
  GroupName,
  inventory,
  original,
  switched,
  same,
  type Group,
  type Identity,
} from './profile.ts';

export const failures = z.enum([
  'invalid',
  'timeout',
  'runner failure',
  'missing report',
  'invalid report',
  'inconsistent observation',
  'budget',
  'cancelled',
  'engine unavailable',
]);
export type Failure = z.infer<typeof failures>;
export const Call = z.strictObject({
  target: z.enum(['quantityTotal', 'freight']),
  input: z.int(),
  expected: z.int(),
  actual: z.int(),
  active: z.string().max(2).nullable(),
  hits: z.int().min(0).max(1),
  covered: z.record(z.string().regex(/^\d{1,2}$/), z.literal(1)),
});
const observed = z.strictObject({
  group: GroupName,
  run: z.string().max(64),
  attempt: z.int().min(1).max(2),
  status: z.enum(['passed', 'failed']),
  exit: z.union([z.literal(0), z.literal(1)]),
  loaded: z.array(hash).min(2).max(3),
  calls: z.array(Call).min(1).max(2),
  assertion: z
    .strictObject({
      name: z.literal('AssertionError'),
      expected: z.string().max(16),
      actual: z.string().max(16),
    })
    .nullable(),
});
export const Trial = z.union([
  observed,
  z.strictObject({
    group: GroupName,
    run: z.string().max(64),
    attempt: z.int().min(1).max(2),
    failure: failures,
  }),
]);
export type Trial = z.infer<typeof Trial>;
export type Run = 'original' | 'dry' | Identity;
export const runId = (run: Run) => (typeof run === 'string' ? run : run.id);
export const controlRuns = ['original', 'original', 'dry', 'dry'] as const;

// Match observed operands to the possible effects of this exact, active
// comparison. A passing report alone says nothing about switch activation.
function changed(run: Run, line: number, input: number) {
  if (typeof run === 'string' || run.line !== line) return false;
  const threshold = line === 7 ? 10 : 50;
  const active =
    run.after === 'true' ||
    (run.after.includes(' > ') && input > threshold) ||
    (run.after.includes(' < ') && input < threshold);
  return active !== input >= threshold;
}
function covered(run: Run, shipping: boolean) {
  if (run === 'original') return [];
  // When a switch wins, Stryker skips the original-expression counter
  // for all four alternatives at that site.
  return inventory
    .filter(
      (m) =>
        (shipping || m.path !== freight) &&
        (run === 'dry' || m.line !== run.line),
    )
    .map((m) => m.nativeId);
}
export function consistent(t: Trial, group: Group, run: Run, attempt: number) {
  if (t.group !== group || t.run !== runId(run) || t.attempt !== attempt)
    return false;
  if ('failure' in t) return true;
  const extra = group === 'wholesale';
  const files = run === 'original' ? original : switched;
  if (
    !same(t.loaded, [
      groups[group].test,
      files[pricing],
      ...(extra ? [files[freight]] : []),
    ])
  )
    return false;
  const input = extra ? 50 : 10;
  const price = extra ? 425000 : 90000;
  // The wholesale assignment overrides L7. L8 can instead switch the tier.
  const delta = changed(run, 8, input)
    ? extra
      ? 25000
      : -5000
    : !extra && changed(run, 7, input)
      ? 10000
      : 0;
  const [first, second] = t.calls;
  if (
    !first ||
    first.target !== 'quantityTotal' ||
    first.expected !== price ||
    first.actual !== price + delta ||
    Boolean(second) !== (extra && delta === 0)
  )
    return false;
  if (
    second &&
    (second.target !== 'freight' ||
      second.expected !== 0 ||
      second.actual !== (changed(run, 3, input) ? 5000 : 0))
  )
    return false;
  for (const call of t.calls) {
    const shipping = call.target === 'freight';
    const active = typeof run === 'string' ? null : run.nativeId;
    const hit = typeof run !== 'string' && (run.path === pricing || shipping);
    if (
      call.input !== input ||
      call.active !== active ||
      call.hits !== Number(hit) ||
      !same(Object.keys(call.covered), covered(run, shipping))
    )
      return false;
  }
  const last = second ?? first;
  return last.expected === last.actual
    ? t.status === 'passed' && t.exit === 0 && t.assertion === null
    : t.status === 'failed' &&
        t.exit === 1 &&
        t.assertion?.expected === String(last.expected) &&
        t.assertion.actual === String(last.actual);
}
