import { z } from 'zod';
import { sha } from '../../contracts/records.ts';
import { coveragePins } from '../coverage/pins.ts';
import { pins } from '../profile.ts';
import {
  consistent,
  controlRuns,
  Trial,
  type Failure,
} from './observations.ts';
import {
  groups,
  Manifest,
  inventory,
  Identity,
  config,
  generator,
  engine,
  same,
  type Group,
} from './profile.ts';

const outcomes = [
  'killed',
  'survived',
  'no coverage',
  'invalid',
  'timeout',
  'excluded',
  'suspected equivalent',
  'unevaluated',
  'inconclusive',
] as const;
const Outcome = z.enum(outcomes);
export type Outcome = z.infer<typeof Outcome>;
const Reason = z.enum([
  'repeated assertion',
  'repeated pass',
  'inactive target',
  'control unavailable',
  'out of scope',
  'review required',
  'disagreement',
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
const Result = z.strictObject({
  identity: Identity,
  trials: z.array(Trial).max(2),
  outcome: Outcome,
  reason: Reason,
});
type Result = z.infer<typeof Result>;
const count = z.int().min(0).max(20);
const Summary = z.strictObject({
  status: z.enum(['complete', 'partial', 'unavailable', 'not applicable']),
  discovered: count,
  eligible: count,
  scored: count,
  counts: z.record(Outcome, count),
  score: z.string().max(12),
  completion: z.string().max(12),
});
const Measurement = z.strictObject({
  manifest: Manifest,
  controls: z.array(Trial).min(1).max(4),
  results: z.array(Result).max(20),
  summary: Summary,
});
export type Measurement = z.infer<typeof Measurement>;
type Decision = Pick<Result, 'outcome' | 'reason'>;
const decision = (outcome: Outcome, reason: Result['reason']): Decision => ({
  outcome,
  reason,
});
function problem(reason: Failure): Decision {
  if (reason === 'invalid' || reason === 'timeout')
    return decision(reason, reason);
  return decision(
    reason === 'budget' || reason === 'cancelled'
      ? 'unevaluated'
      : 'inconclusive',
    reason,
  );
}
// The pinned inventory admits no static exclusions or equivalent candidates.
// A policy flag cannot be supplied by a receipt to shrink eligibility.
export function classify(
  trials: Trial[],
  review: 'eligible' | 'excluded' | 'suspected equivalent' = 'eligible',
): Decision {
  if (review === 'excluded') return decision(review, 'out of scope');
  if (review === 'suspected equivalent')
    return decision(review, 'review required');
  const [a, b] = trials;
  if (a && 'failure' in a) return problem(a.failure);
  if (b && 'failure' in b) return problem(b.failure);
  if (!a || !b || !same({ ...a, attempt: 2 }, b))
    return decision('inconclusive', 'disagreement');
  if (!a.calls.at(-1)?.hits)
    return a.status === 'passed'
      ? decision('no coverage', 'inactive target')
      : decision('inconclusive', 'disagreement');
  return a.status === 'failed'
    ? decision('killed', 'repeated assertion')
    : decision('survived', 'repeated pass');
}
export function summarize(
  results: Pick<Result, 'outcome'>[],
  clean: boolean,
): Measurement['summary'] {
  const counts = z
    .record(Outcome, count)
    .parse(
      Object.fromEntries(
        outcomes.map((key) => [
          key,
          results.filter((r) => r.outcome === key).length,
        ]),
      ),
    );
  const eligible = results.length - counts.excluded,
    scored = counts.killed + counts.survived;
  return {
    status: !clean
      ? 'unavailable'
      : !eligible
        ? 'not applicable'
        : scored === eligible
          ? 'complete'
          : 'partial',
    discovered: results.length,
    eligible,
    scored,
    counts,
    score: scored ? counts.killed + '/' + scored : 'N/A',
    completion: eligible ? scored + '/' + eligible : 'N/A',
  };
}
export function measurement(
  group: Group,
  controls: Trial[],
  batches: Trial[][],
): Measurement {
  const clean =
    controls.length === 4 &&
    controls.every((t) => !('failure' in t) && t.status === 'passed');
  const results = inventory.map((identity, i) => {
    const trials = batches[i] ?? [];
    return {
      identity,
      trials,
      ...(clean
        ? classify(trials)
        : decision('unevaluated', 'control unavailable')),
    };
  });
  return {
    manifest: groups[group],
    controls,
    results,
    summary: summarize(results, clean),
  };
}
function valid(group: Group, m: Measurement) {
  if (!same(m.manifest, groups[group]) || m.results.length !== inventory.length)
    return false;
  let clean = true;
  for (const [i, t] of m.controls.entries()) {
    const run = controlRuns[i];
    if (
      !clean ||
      !run ||
      !consistent(t, group, run, 1 + (i % 2)) ||
      ('failure' in t && t.failure === 'engine unavailable' && i !== 0)
    )
      return false;
    clean = !('failure' in t) && t.status === 'passed';
  }
  if (clean && m.controls.length !== 4) return false;
  let stopped: Failure | undefined;
  for (const [i, result] of m.results.entries()) {
    const id = inventory[i];
    if (!id || !same(id, result.identity)) return false;
    const trials = result.trials;
    if (!clean) {
      if (trials.length) return false;
      continue;
    }
    if (!trials.length) return false;
    for (const [k, t] of trials.entries()) {
      if (!consistent(t, group, id, k + 1)) return false;
      if (stopped && (!('failure' in t) || t.failure !== stopped)) return false;
      if ('failure' in t) {
        if (k !== trials.length - 1 || t.failure === 'engine unavailable')
          return false;
        if (t.failure === 'budget' || t.failure === 'cancelled')
          stopped = t.failure;
      } else if (trials.length !== 2) return false;
    }
  }
  const expected = measurement(
    group,
    m.controls,
    m.results.map((r) => r.trials),
  );
  return (
    same(m.summary, expected.summary) &&
    m.results.every(
      (r, i) =>
        r.outcome === expected.results[i]?.outcome &&
        r.reason === expected.results[i]?.reason,
    )
  );
}
// Only failures of a single worker allow later work. The generator runs once
// and both groups share the same cancellation signal and deadline.
export function terminal(m: Measurement) {
  const t = m.controls.at(-1);
  if (
    t &&
    'failure' in t &&
    ['budget', 'cancelled', 'engine unavailable'].includes(t.failure)
  )
    return t.failure;
  const last = m.results.at(-1)?.reason;
  return last === 'budget' || last === 'cancelled' ? last : undefined;
}
function sequence(first: Measurement, second: Measurement) {
  const stop = terminal(first);
  const start = second.controls[0];
  if (stop)
    return (
      second.controls.length === 1 &&
      start &&
      'failure' in start &&
      start.failure === stop
    );
  return terminal(second) !== 'engine unavailable';
}
export const metadata = {
  version: 1,
  collector: 'receipts-switch@1',
  engine,
  config,
  generator,
  harness: pins.config,
  installation: coveragePins.install,
  claimId: 'boundary-1',
  maxMutants: 20,
  maxMs: 300000,
} as const;
export const Mutation = z
  .strictObject({
    version: z.literal(1),
    collector: z.literal(metadata.collector),
    engine: z.literal(engine),
    config: z.literal(config),
    generator: z.literal(generator),
    harness: z.literal(pins.config),
    installation: z.literal(coveragePins.install),
    claimId: z.literal('boundary-1'),
    maxMutants: z.literal(20),
    maxMs: z.literal(300000),
    head: sha,
    mergeBase: sha,
    blob: sha,
    selected: Measurement,
    wholesale: Measurement,
  })
  .refine(
    (m) =>
      valid('selected', m.selected) &&
      valid('wholesale', m.wholesale) &&
      sequence(m.selected, m.wholesale),
    'INFEASIBLE_MUTATION',
  );
export type Mutation = z.infer<typeof Mutation>;
export function operationalFailure(m: Mutation) {
  return [m.selected, m.wholesale].some(
    (g) =>
      g.summary.status === 'unavailable' ||
      g.results.some(
        (r) => !['killed', 'survived', 'no coverage'].includes(r.outcome),
      ),
  );
}
