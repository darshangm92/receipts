import { Receipt } from '../contracts/receipt.ts';
import { mutationReport } from '../evidence/mutation/render.ts';
import { score, armScore } from '../evidence/coverage/contract.ts';
export function markdown(input: unknown): string {
  const r = Receipt.parse(input);
  const [c] = r.claims;
  const [d] = r.decisions;
  const revisions = r.revisions;
  const coverage = r.optional.coverage;
  const mutation = r.optional.mutation;
  const measurement = coverage === 'not run' ? null : coverage.measurement;
  const control =
    coverage === 'not run' ? null : coverage.comparison.measurement;
  return [
    '# ' + c.title + ' · ' + d.verdict,
    '',
    'Local trusted fixture · Advisory · One claim · ' + r.checks[0].status,
    '',
    'Fixture operands checked. Record alone is not proof of execution (producer not authenticated).',
    '',
    c.id + ' — ' + c.excerpt,
    '',
    'Case `' +
      c.caseId +
      '` at `' +
      c.path +
      ':5` calls `' +
      c.target +
      '`. Values are in paise.',
    '',
    '| Evidence | Side | Attempt | Input | Expected | Actual | Outcome |',
    '| --- | --- | ---: | ---: | ---: | ---: | --- |',
    ...r.observations.map(
      (o) =>
        '| ' +
        [
          o.id,
          o.revision,
          o.attempt,
          o.input,
          o.expected,
          o.actual,
          o.outcome,
        ].join(' | ') +
        ' |',
    ),
    '',
    'Rule `' +
      d.rule +
      '@' +
      d.ruleVersion +
      '` · `' +
      d.rationale +
      '`. ' +
      d.nextAction,
    '',
    '- Base tip and merge base `' + revisions.mergeBase + '`',
    '- Head `' + revisions.head + '`',
    '- Identical test blob `' + r.selection.blob + '`',
    '',
    d.limitations +
      (mutation !== 'not run'
        ? ''
        : measurement
          ? ' Mutation not run.'
          : ' Coverage and mutation were not run.'),
    ...(measurement && control
      ? [
          '',
          '## Advisory changed-line coverage',
          'Selected `' +
            c.caseId +
            '` · ' +
            score(measurement) +
            ' (' +
            measurement.hits +
            '/' +
            measurement.eligible +
            ') · ' +
            measurement.unknown +
            ' unknown · ' +
            measurement.excluded +
            ' excluded · ' +
            measurement.deleted +
            ' deleted.',
          'Vitest V8 4.1.12 · source maps v3 · mapped branch arms ' +
            armScore(measurement) +
            '.',
          ...measurement.files.map(
            (f) =>
              '- `' +
              f.path +
              '` (' +
              f.mapping +
              ') ' +
              f.lines.map((l) => 'L' + l.number + ' ' + l.state).join(', '),
          ),
          '',
          'Separate control including wholesale shipping · ' +
            score(control) +
            ' (' +
            control.hits +
            '/' +
            control.eligible +
            ') · ' +
            control.unknown +
            ' unknown · mapped branch arms ' +
            armScore(control) +
            '. No control hits contribute to the selected result. Coverage cannot establish relevance or proof.',
          ...control.files
            .filter((f) => f.mapping !== 'verified')
            .map((f) => '- Control `' + f.path + '` (' + f.mapping + ')'),
        ]
      : []),
    '',
    ...(mutation !== 'not run'
      ? mutationReport(mutation, false)
      : [
          'Reproduce with `npm run demo -- ' +
            (measurement ? 'coverage-gap' : c.title) +
            '`.',
        ]),
    '',
  ].join('\n');
}
