import {
  score,
  armScore,
  type Coverage,
  type Measurement,
} from '../evidence/coverage/contract.ts';
import type { Assessment } from '../contracts/assessment.ts';
import { priorities } from '../rules/attribution.ts';
import { mutationReport } from '../evidence/mutation/render.ts';
import type { Mutation } from '../evidence/mutation/contract.ts';

const provenance = [
  'local-trusted-fixture',
  'stipulated',
  'replay of local-trusted-fixture',
  'replay of stipulated',
];
function recordedSummary(m: Measurement) {
  const info =
    m.status === 'complete'
      ? score(m) + ' (' + m.hits + '/' + m.eligible + ')'
      : m.hits + '/' + m.eligible + ' known lines hit';
  const reasons = m.files
    .filter((f) => f.mapping !== 'verified')
    .map((f) => f.path + ' (' + f.mapping + ')');
  return [
    m.status,
    info,
    m.unknown + ' unknown',
    'branch arms ' + armScore(m),
    ...reasons,
  ].join(' · ');
}
export function advisory(
  report: Assessment,
  source: string,
  recorded: Coverage | 'replacement' | 'not run' = 'not run',
  mutation: Mutation | 'not run' = 'not run',
) {
  const { overall, decisions, checks } = report;
  return [
    '# Advisory assessment · ' +
      (provenance.includes(source) ? source : 'unavailable'),
    ...(source === 'replay of local-trusted-fixture'
      ? [
          'Recorded fixture v1. Operands checked, producer and revision IDs unauthenticated. No fresh execution.',
        ]
      : source === 'replay of stipulated'
        ? ['Synthetic inputs. No execution.']
        : []),
    overall.status + ' · priority ' + (overall.priority ?? 'none'),
    priorities.map((v) => v + ' ' + String(overall.counts[v])).join(' · '),
    '',
    '| Claim | Verdict | Rule | Check | Reason | Cases (base / head) | Next step |',
    '| --- | --- | --- | --- | --- | --- | --- |',
    ...decisions.map((d) => {
      const cases = checks
        .filter((o) => d.links.includes(o.id))
        .map((o) => o.id + ' (' + o.base + ' / ' + o.head + ')');
      if (d.reason === 'stale-evidence')
        cases.push(...d.links.map((id) => id + ' (stale evidence)'));
      return (
        '| ' +
        [
          d.claimId,
          d.verdict,
          d.rule + '@' + d.ruleVersion,
          d.status,
          d.reason,
          cases.join(', ') || 'none',
          d.nextAction,
        ].join(' | ') +
        ' |'
      );
    }),
    '',
    'Limited to declared examples. Two attempts cannot exclude all flakes.' +
      (recorded === 'not run' ? ' Coverage and mutation not run.' : ''),
    ...(recorded === 'not run'
      ? []
      : recorded === 'replacement'
        ? [
            'Regression-only assessment. Recorded coverage is not attributed to replacement claims. ' +
              (mutation === 'not run'
                ? 'Mutation not run.'
                : 'Recorded mutations are also withheld.'),
          ]
        : [
            'Recorded coverage · advisory only. Replay did not rerun coverage.' +
              (mutation === 'not run' ? ' Mutation not run.' : ''),
            'Selected boundary/ten · ' + recordedSummary(recorded.measurement),
            'Broader control · ' +
              recordedSummary(recorded.comparison.measurement),
            ...(mutation === 'not run'
              ? ['Reproduce with `npm run demo -- coverage-gap`.']
              : mutationReport(mutation, true)),
          ]),
  ].join('\n');
}
