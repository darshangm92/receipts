import { it, expect } from 'vitest';
import { metrics, timing, ratio } from '../../eval/golden-prs/audit.ts';
import { simulate } from '../../eval/golden-prs/premises.ts';
import { readFileSync } from 'node:fs';
import { Case, Label } from '../../eval/golden-prs/audit.ts';
const cases = Case.array().parse(
  JSON.parse(readFileSync('eval/golden-prs/cases/development.json', 'utf8')),
);
const labels = Label.array().parse(
  JSON.parse(readFileSync('eval/golden-prs/labels/development.json', 'utf8')),
);
it('retains a missing decision in its class denominator and excludes it from correctly unmapped', () => {
  const m = metrics([], labels, []);
  expect(m.agreement).toEqual(ratio(0, 19));
  expect(m.decisions.missing.value).toBe(1);
  expect(m.mapping.correctlyUnmapped).toEqual([]);
  expect(m.mapping.precision.value).toBeNull();
  expect(m.mismatches).toHaveLength(19);
});
it('charges a wrong strong decision and counts only matched claim-case links', () => {
  const row = cases.find((c) => c.id === 'mixed'),
    label = labels.find((c) => c.id === 'mixed');
  if (!row || !label) throw new Error('MISSING_FIXTURE');
  const r = simulate(row);
  const first = r.assessment.decisions[0];
  if (!first) throw new Error('MISSING_DECISION');
  first.verdict = 'Contradicted';
  first.links = [];
  const m = metrics(
    [{ id: row.id, source: r.source, assessment: r.assessment }],
    [label],
    [{ id: row.id, milliseconds: 1, status: 'completed' }],
  );
  expect(m.agreement.value).toBe(0.5);
  expect(m.mapping.recall.value).toBe(0.5);
  expect(
    m.classes.find((c) => c.class === 'Contradicted')?.incorrectPredicted,
  ).toEqual(ratio(1, 2));
  expect(m.regression.detected.value).toBeNull();
});
it('uses nearest-rank p95 and midpoint median and reports empty samples', () => {
  expect(timing([]).p95).toBeNull();
  expect(timing([9, 1, 7, 3])).toEqual({
    samples: 4,
    min: 1,
    median: 5,
    p95: 9,
    max: 9,
  });
});
