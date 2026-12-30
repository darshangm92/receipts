import { useState } from 'react';
import raw from '../../../evidence/s2/receipt.json?raw';
import { parseReceipt } from '../../../packages/core/src/contracts/receipt.ts';
import { score } from '../../../packages/core/src/evidence/coverage/contract.ts';
import {
  scores,
  counts,
} from '../../../packages/core/src/evidence/mutation/render.ts';
import type { Measurement } from '../../../packages/core/src/evidence/mutation/contract.ts';

function Observation({ result }: { result: Measurement['results'][number] }) {
  const t = result.trials[0];
  const call = t && !('failure' in t) ? t.calls.at(-1) : undefined;
  return (
    <>
      <strong>{result.outcome}</strong> · {result.reason}
      {call &&
        result.trials.length === 2 &&
        ['killed', 'survived', 'no coverage'].includes(result.outcome) && (
          <p>
            Both attempts · {call.target}({call.input}) returned {call.actual}{' '}
            paise. Expected {call.expected}. Switch hits per attempt {call.hits}
            .
          </p>
        )}
    </>
  );
}
export function MutationDemo() {
  const [extra, setExtra] = useState(false);
  const receipt = parseReceipt(raw);
  const { mutation: m, coverage: c } = receipt.optional;
  if (m === 'not run' || c === 'not run') return <h1>Mutation not run</h1>;
  const selected = m.selected.results.find(
    (r) => r.identity.id === 'src/pricing.ts#8:7/gt',
  );
  const other = m.wholesale.results.find(
    (r) => r.identity.id === selected?.identity.id,
  );
  if (!selected || !other) throw new Error('MISSING_MUTANT');
  const group = extra ? m.wholesale : m.selected;
  const example = extra ? other : selected;
  const { identity: id } = example;
  const label = extra
    ? 'Wholesale test at 50 units'
    : 'Selected test at 10 units';
  const line = c.measurement.files
    .find((f) => f.path === id.path)
    ?.lines.find((l) => l.number === id.line);
  const gap = selected.outcome === 'survived' && other.outcome === 'killed';
  return (
    <>
      <div className="crumbs">
        <a href="#/receipts">Receipt history</a> / Mutation demo
      </div>
      <div className="row">
        <span className="origin">Local demonstration</span>
        <span className={'badge ' + receipt.decisions[0].verdict}>
          {receipt.decisions[0].verdict}
        </span>
      </div>
      <h1>Would the test catch a changed threshold?</h1>
      <p className="note">
        Local pilot · Advisory only. Measured separately from PRs #3 and #4.
      </p>
      <p className="lead">
        {receipt.claims[0].excerpt} The selected test, boundary/ten, proves this
        example. Mutation evidence is advisory and cannot change the verdict.
      </p>
      <section className="panel mutation-example">
        <h2>Where wholesale pricing starts</h2>
        <p>
          Selected line coverage {score(c.measurement)} · {id.path} L{id.line}{' '}
          {line?.state}. The code below changes only the comparison.
        </p>
        <div className="comparison coverage-scores">
          <div>
            <span>Original</span>
            <strong>
              <code>{id.before}</code>
            </strong>
          </div>
          <div>
            <span>Mutation</span>
            <strong>
              <code>{id.after}</code>
            </strong>
          </div>
        </div>
        <p>
          {id.operator} · column {id.column}
        </p>
        {gap && (
          <p>
            At ten units, both comparisons are false. The changed rule removes
            the wholesale discount at exactly fifty units. Add a fifty-unit
            assertion to catch it.
          </p>
        )}
        <label className="coverage-toggle">
          <input
            type="checkbox"
            checked={extra}
            onChange={(e) => setExtra(e.target.checked)}
          />
          Inspect the separate wholesale test
        </label>
        <div aria-live="polite" aria-atomic="true" className="mutation-result">
          <h3>{label}</h3>
          <Observation result={example} />
        </div>
      </section>
      <h2 className="diff-heading">Mutation results · {label}</h2>
      <p>
        {group.manifest.title} · {group.manifest.path}
      </p>
      <p>{scores(group)}</p>
      {group.summary.status === 'unavailable' ? (
        <p role="status">
          Control unavailable. No reliable mutation score or survivor count.
        </p>
      ) : (
        <p>{counts(group)}</p>
      )}
      {group.controls.map((t) =>
        'failure' in t ? <p key={t.run}>Control · {t.failure}</p> : null,
      )}
      <p>
        Score counts kills among kills and survivors. Completion counts scored
        mutations among all eligible mutations. A switch the test never reached
        earns no credit. “No coverage” means unreached. Unevaluated or excluded
        cases earn no credit. The two tests are measured separately.
      </p>
      <details className="panel">
        <summary>Inspect all {group.summary.discovered} mutations</summary>
        {group.results.map((r) => (
          <section className="mutation-item" key={r.identity.id}>
            <h3>
              {r.identity.path} L{r.identity.line} · {r.identity.operator}
            </h3>
            <p>
              <code>{r.identity.before}</code> → <code>{r.identity.after}</code>
            </p>
            <Observation result={r} />
          </section>
        ))}
      </details>
      <details className="panel">
        <summary>Scope and reproduction</summary>
        <h3>Selected coverage</h3>
        {c.measurement.files.map((file) => (
          <p key={file.path}>
            {file.path} ·{' '}
            {file.lines
              .filter((l) => l.state !== 'excluded')
              .map((l) => 'L' + l.number + ' ' + l.state)
              .join(' · ')}
          </p>
        ))}
        <p>
          Recorded {m.engine} switches in the pinned pricing and freight
          comparisons. Passing examples cannot prove equivalent behavior. No
          arithmetic expression changed.
        </p>
        <p>
          Base <code>{m.mergeBase}</code>
        </p>
        <p>
          Head <code>{m.head}</code>
        </p>
        <code>npm run demo -- surviving-mutant</code>
      </details>
    </>
  );
}
