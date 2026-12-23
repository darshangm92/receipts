import { Receipt } from '../contracts/receipt.ts';
export function markdown(input: unknown): string {
  const r = Receipt.parse(input);
  const [c] = r.claims;
  const [d] = r.decisions;
  const revisions = r.revisions;
  return [
    '# ' + c.title + ' · ' + d.verdict,
    '',
    'Local trusted fixture · Advisory · One claim · ' + r.checks[0].status,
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
    d.limitations + ' Coverage and mutation were not run.',
    '',
    'Reproduce with `npm run demo -- ' + c.title + '`.',
    '',
  ].join('\n');
}
