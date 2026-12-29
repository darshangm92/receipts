import type { Mutation, Measurement } from './contract.ts';
export function scores(m: Measurement) {
  const { summary: s } = m;
  return [
    s.status,
    'score ' +
      s.score +
      (s.status === 'complete' && s.scored
        ? ' (' + Number(((100 * s.counts.killed) / s.scored).toFixed(1)) + '%)'
        : ''),
    'completion ' + s.completion + ' scored / eligible',
    s.discovered + ' candidates',
  ].join(' · ');
}
export const counts = (m: Measurement) =>
  Object.entries(m.summary.counts)
    .map(([label, n]) => label + ' ' + n)
    .join(' · ');
export function mutationReport(m: Mutation, recorded: boolean) {
  const lines = [
    '',
    '## Advisory mutation evidence',
    (recorded
      ? 'Recorded mutation evidence. Replay did not rerun mutations.'
      : 'New mutation execution.') +
      ' ' +
      m.engine +
      ' · two attempts per scored result.',
  ];
  for (const group of [m.selected, m.wholesale]) {
    lines.push(
      '',
      group.manifest.group === 'selected'
        ? 'Selected boundary/ten'
        : 'Separate wholesale test at 50 units',
      scores(group),
      group.summary.status === 'unavailable'
        ? 'No reliable mutation score or survivor count.'
        : counts(group),
    );
    for (const t of group.controls)
      if ('failure' in t) lines.push('Control unavailable · ' + t.failure);
    for (const r of group.results) {
      const id = r.identity;
      lines.push(
        '- `' +
          id.path +
          '` L' +
          id.line +
          ':' +
          id.column +
          ' ' +
          id.operator +
          ' `' +
          id.before +
          '` → `' +
          id.after +
          '` · ' +
          r.outcome +
          ' · ' +
          r.reason,
      );
    }
  }
  return [
    ...lines,
    'Score uses kills / (kills + survivors). Completion includes all eligible mutants in the denominator. Unavailable means no reliable measurement. The extra test cannot change selected results or the regression verdict.',
    'Reproduce with `npm run demo -- surviving-mutant`.',
  ];
}
