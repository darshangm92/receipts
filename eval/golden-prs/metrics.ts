import type { Assessment } from '../../packages/core/src/contracts/assessment.ts';
import { priorities } from '../../packages/core/src/rules/attribution.ts';

export type Trace = { id: string; source: string; assessment: Assessment };
type Label = {
  id: string;
  expectations: {
    claim: string;
    expected: string;
    failure: string;
    links: string[];
  }[];
};

export function score(predictions: Trace[], labels: Label[]) {
  if (
    new Set(predictions.map((p) => p.id)).size !== predictions.length ||
    predictions.some(
      (p) =>
        new Set(p.assessment.decisions.map((d) => d.claimId)).size !==
        p.assessment.decisions.length,
    )
  )
    throw new Error('DUPLICATE_PREDICTION');
  const rows = labels.flatMap((scenario) => {
    const actual =
      predictions.find((p) => p.id === scenario.id)?.assessment.decisions ?? [];
    return scenario.expectations.map((e) => {
      const d = actual.find((d) => d.claimId === e.claim);
      const hits = e.links.filter((id) => d?.links.includes(id)).length;
      return {
        id: e.claim,
        expected: e.expected,
        predicted: d?.verdict ?? 'missing',
        failure: e.failure === d?.reason,
        links: hits === e.links.length && hits === d?.links.length,
        hits,
        found: d?.links.length ?? 0,
        required: e.links.length,
      };
    });
  });
  const confusion = priorities.map((expected) => {
    const group = rows.filter((r) => r.expected === expected);
    const correct = group.filter((r) => r.predicted === expected).length;
    const predicted = rows.filter((r) => r.predicted === expected).length;
    return {
      expected,
      ...Object.fromEntries(
        [...priorities, 'missing'].map((v) => [
          v,
          group.filter((r) => r.predicted === v).length,
        ]),
      ),
      falsePositive: [predicted - correct, rows.length - group.length],
      falseNegative: [group.length - correct, group.length],
      incorrectPredictions: [predicted - correct, predicted],
    };
  });
  const mismatches = rows.filter(
    (r) => r.predicted !== r.expected || !r.failure || !r.links,
  );
  const unexpected = predictions.flatMap((p) =>
    p.assessment.decisions
      .filter(
        (d) =>
          !labels
            .find((l) => l.id === p.id)
            ?.expectations.some((e) => e.claim === d.claimId),
      )
      .map((d) => d.claimId),
  );
  return {
    scenarios: labels.length,
    claims: rows.length,
    correct: rows.filter((r) => r.expected === r.predicted).length,
    conditions: rows.filter((r) => r.failure).length,
    links: {
      correct: rows.reduce((n, r) => n + r.hits, 0),
      predicted: rows.reduce((n, r) => n + r.found, 0),
      expected: rows.reduce((n, r) => n + r.required, 0),
      unmapped: rows.filter((r) => !r.found).map((r) => r.id),
    },
    confusion,
    mismatches,
    unexpected,
  };
}
