import { z } from 'zod';
import { score, type Trace } from './metrics.ts';
import { type Receipt } from '../../packages/core/src/contracts/receipt.ts';
import { priorities } from '../../packages/core/src/rules/attribution.ts';

export const Case = z
  .object({
    id: z.string(),
    family: z.string(),
    premise: z.string(),
    claims: z.array(
      z.object({ id: z.string(), text: z.string(), type: z.string() }),
    ),
    caseRefs: z.array(z.string()),
    optionalSpecification: z.string().optional(),
  })
  .strict();
export const Label = z
  .object({
    id: z.string(),
    expectations: z.array(
      z
        .object({
          claim: z.string(),
          expected: z.enum(priorities),
          failure: z.string(),
          reason: z.string(),
          links: z.array(z.string()),
        })
        .strict(),
    ),
  })
  .strict();
export type Row = z.infer<typeof Case>;
export type Label = z.infer<typeof Label>;
export const ratio = (numerator: number, denominator: number) => ({
  numerator,
  denominator,
  value: denominator ? numerator / denominator : null,
});
export function normalizeReceipt(r: Receipt) {
  const role = (sha: string) => {
    if (sha === r.revisions.head) return 'head';
    if (sha === r.revisions.mergeBase) return 'merge-base';
    if (sha === r.revisions.baseTip) return 'base-tip';
    throw new Error('UNKNOWN_REVISION');
  };
  return {
    ...r,
    run: 'fixture-run',
    revisions: Object.fromEntries(
      Object.entries(r.revisions).map(([k, v]) => [k, role(v)]),
    ),
    observations: r.observations.map((o) => ({
      ...o,
      commit: role(o.commit),
      durationMs: null,
    })),
  };
}
export type Sample = {
  id: string;
  milliseconds: number;
  status: 'completed' | 'failed' | 'cancelled' | 'timeout';
};
export function timing(values: number[]) {
  const ordered = values.toSorted((a, b) => a - b),
    n = ordered.length;
  return {
    samples: n,
    min: ordered[0] ?? null,
    median: n
      ? ((ordered[Math.floor((n - 1) / 2)] ?? 0) +
          (ordered[Math.floor(n / 2)] ?? 0)) /
        2
      : null,
    p95: ordered[Math.ceil(0.95 * n) - 1] ?? null,
    max: ordered.at(-1) ?? null,
  };
}
export function metrics(traces: Trace[], labels: Label[], samples: Sample[]) {
  const measured = score(traces, labels);
  const claims = labels.flatMap((l) =>
    l.expectations.map((e) => {
      const d = traces
        .find((t) => t.id === l.id)
        ?.assessment.decisions.find((d) => d.claimId === e.claim);
      return {
        scenario: l.id,
        claim: e.claim,
        expected: e.expected,
        observed: d?.verdict ?? 'missing',
        expectedCondition: e.failure,
        observedCondition: d?.reason ?? 'missing',
        expectedLinks: e.links,
        observedLinks: d?.links ?? [],
        status: d?.status ?? 'missing',
      };
    }),
  );
  const correctlyUnmapped = claims
    .filter(
      (c) =>
        !c.expectedLinks.length &&
        c.status !== 'missing' &&
        !c.observedLinks.length,
    )
    .map((c) => c.claim);
  const mismatches = claims.filter(
    (c) =>
      c.expected !== c.observed ||
      c.expectedCondition !== c.observedCondition ||
      JSON.stringify(c.expectedLinks.toSorted()) !==
        JSON.stringify(c.observedLinks.toSorted()),
  );
  const sources = Object.fromEntries(
    ['local-trusted-fixture', 'stipulated'].map((s) => [
      s,
      traces.filter((t) => t.source === s).length,
    ]),
  );
  const completed = samples.filter((s) => s.status === 'completed');
  const regression = (id: string) =>
    traces
      .find((t) => t.id === id)
      ?.assessment.decisions.some(
        (d) => d.verdict === 'Proven' && d.reason === 'intended-assertion',
      ) ?? false;
  const positives = labels.filter((l) => l.id === 'boundary'),
    negatives = labels.filter((l) => l.id === 'already-green');
  const expectedIds = new Set(labels.map((l) => l.id));
  const attempts = traces.flatMap((t) =>
    t.assessment.evidence.map((e) => ({ source: t.source, event: e.event })),
  );
  const measuredAttempts = attempts.filter(
    (e) => e.source === 'local-trusted-fixture',
  );
  const stipulatedAttempts = attempts.filter((e) => e.source === 'stipulated');
  const failureCounts = (events: typeof attempts) =>
    Object.fromEntries(
      [
        ...new Set(
          events.flatMap((e) =>
            e.event.kind === 'error' ? [e.event.failure] : [],
          ),
        ),
      ].map((f) => [
        f,
        events.filter((e) => e.event.kind === 'error' && e.event.failure === f)
          .length,
      ]),
    );
  return {
    scenarios: labels.length,
    claims: claims.length,
    attempts: {
      actualVitest: measuredAttempts.length,
      stipulatedSlots: stipulatedAttempts.length,
      actualFailures: failureCounts(measuredAttempts),
      stipulatedFailures: failureCounts(stipulatedAttempts),
    },
    agreement: ratio(measured.correct, claims.length),
    conditions: ratio(measured.conditions, claims.length),
    mapping: {
      precision: ratio(measured.links.correct, measured.links.predicted),
      recall: ratio(measured.links.correct, measured.links.expected),
      correctlyUnmapped,
    },
    confusion: measured.confusion,
    classes: measured.confusion.map((row) => {
      const positives = row.falseNegative[1] ?? 0,
        misses = row.falseNegative[0] ?? 0;
      return {
        class: row.expected,
        accuracy: ratio(positives - misses, positives),
        errors: misses,
        falsePositive: ratio(
          row.falsePositive[0] ?? 0,
          row.falsePositive[1] ?? 0,
        ),
        falseNegative: ratio(misses, positives),
        incorrectPredicted: ratio(
          row.incorrectPredictions[0] ?? 0,
          row.incorrectPredictions[1] ?? 0,
        ),
      };
    }),
    regression: {
      detected: ratio(
        positives.filter((l) => regression(l.id)).length,
        positives.length,
      ),
      falseAlarms: ratio(
        negatives.filter((l) => regression(l.id)).length,
        negatives.length,
      ),
    },
    decisions: {
      inconclusive: ratio(
        claims.filter((c) => c.status === 'inconclusive').length,
        claims.length,
      ),
      missing: ratio(
        claims.filter((c) => c.status === 'missing').length,
        claims.length,
      ),
    },
    reliability: {
      completed: ratio(completed.length, samples.length),
      failed: samples.filter((s) => s.status === 'failed').length,
      cancelled: samples.filter((s) => s.status === 'cancelled').length,
      timeouts: samples.filter((s) => s.status === 'timeout').length,
      excluded: 0,
      runtimeMs: timing(completed.map((s) => s.milliseconds)),
    },
    sources,
    mismatches,
    unexpected: [
      ...measured.unexpected,
      ...traces.filter((t) => !expectedIds.has(t.id)).map((t) => t.id),
    ],
  };
}
