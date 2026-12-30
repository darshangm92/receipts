import { useState } from 'react';
import receipt from '../../../evidence/s1/receipt.json?raw';
import pricing from '../../../fixtures/mini-cpq/scenarios/s1/pricing.ts?raw';
import freight from '../../../fixtures/mini-cpq/scenarios/s1/freight.ts?raw';
import { parseReceipt } from '../../../packages/core/src/contracts/receipt.ts';
import {
  score,
  armScore,
  type Measurement,
} from '../../../packages/core/src/evidence/coverage/contract.ts';

const descriptions = {
  hit: 'Exercised',
  miss: 'Missed',
  excluded: 'Excluded',
  unknown: 'Unknown',
};
function summary(m: Measurement) {
  if (m.status === 'unavailable') return `unavailable · ${m.unknown} unknown`;
  if (m.status === 'not applicable') return 'N/A';
  const misses = m.eligible - m.hits;
  return m.status === 'partial'
    ? `partial · ${misses} known ${misses === 1 ? 'miss' : 'misses'} · ${m.unknown} unknown`
    : `${misses} missed`;
}
export function CoverageDemo() {
  const [broad, setBroad] = useState(false);
  const r = parseReceipt(receipt);
  const c = r.optional.coverage;
  if (c === 'not run') return <h1>Coverage not run</h1>;
  const d = r.decisions[0];
  const primary = c.measurement;
  const other = c.comparison.measurement;
  const m = broad ? other : primary;
  return (
    <>
      <div className="crumbs">
        <a href="#/receipts">Receipt history</a> / Coverage demo
      </div>
      <div className="row">
        <span className="origin">Local demonstration</span>
        <span className={'badge ' + d.verdict}>{d.verdict}</span>
      </div>
      <h1>What did the ten-unit test exercise?</h1>
      <p className="note">
        Local pilot · Advisory only. Measured separately from PRs #3 and #4.
      </p>
      <p className="lead">
        {r.claims[0].excerpt} The test fails twice on base and passes twice on
        head. That establishes the price at ten units. Wholesale pricing and
        shipping need their own checks.
      </p>
      <section className="panel">
        <h2>Changed executable lines</h2>
        <div className="comparison coverage-scores">
          {[primary, other].map((group, i) => (
            <div key={i}>
              <span>{i ? 'Broader control' : 'Selected test'}</span>
              <strong>
                {score(group)}
                {group.eligible > 0 && ` · ${group.hits}/${group.eligible}`}
                {group.status === 'partial' && group.eligible > 0 && ' known'}
              </strong>
              <small>
                {i ? '+ ' + c.comparison.additionalTest : c.selected[0].caseId}
              </small>
            </div>
          ))}
        </div>
        <p className="note">
          Only the selected test contributes to the claim’s coverage. Line hits
          cannot establish relevance or change a verdict.
        </p>
        <label className="coverage-toggle">
          <input
            type="checkbox"
            checked={broad}
            onChange={(e) => setBroad(e.target.checked)}
          />{' '}
          Show the broader control in the diff
        </label>
      </section>
      <h2 className="diff-heading" aria-live="polite" aria-atomic="true">
        {broad ? 'Broader control' : 'Selected test'} · {summary(m)}
      </h2>
      <p>
        Mapping {m.status} · {m.unknown} unknown · {m.excluded} excluded ·{' '}
        {m.deleted} removed.{' '}
        {armScore(m) === 'unavailable'
          ? 'Mapped branch arms unavailable.'
          : `Mapped branch arms exercised ${armScore(m)}.`}
      </p>
      {m.files.map((file) => {
        const source = (
          file.path === 'src/pricing.ts' ? pricing : freight
        ).split('\n');
        return (
          <section className="panel diff" key={file.path}>
            <div className="row">
              <h3>{file.path}</h3>
              <span>Map {file.mapping}</span>
            </div>
            {file.lines.map((l) => (
              <div className={'diff-line ' + l.state} key={l.number}>
                <span>
                  L{l.number} · {descriptions[l.state]}
                </span>
                <code>{source[l.number - 1]}</code>
                {l.branches && (
                  <small>
                    {l.branches.filter(Boolean).length}/{l.branches.length} arms
                  </small>
                )}
              </div>
            ))}
          </section>
        );
      })}
      <details className="panel">
        <summary>Mapping and reproduction</summary>
        <p>
          {c.collector} · source map v{c.mapVersion}. Count each changed
          TypeScript statement line once. Comments, declarations without
          counters, closing braces and removed lines are excluded. Missing
          mappings remain unknown. Branch arms are grouped at the changed
          decision, including the implicit else.
        </p>
        <p>
          Regression rule {d.rule} v{d.ruleVersion} · {d.rationale}.{' '}
          {d.limitations} Mutation{' '}
          {r.optional.mutation === 'not run' ? 'not run' : 'recorded'}.
        </p>
        <p>
          Selected {c.selected[0].path} · {c.selected[0].caseId}
        </p>
        <p>
          Base <code>{c.mergeBase}</code>
        </p>
        <p>
          Head <code>{c.head}</code>
        </p>
        <code>npm run demo -- coverage-gap</code>
      </details>
    </>
  );
}
