import { useState } from 'react';
import {
  filter,
  labels,
  verdicts,
  type Claim,
  type Receipt,
} from './ledger.ts';
import { money } from '../../../fixtures/mini-cpq/src/Quote.tsx';

export const link = (receipt: Receipt, claim?: Claim) =>
  '#/receipts/' + receipt.id + (claim ? '/' + claim.id : '');
const symbols = { Proven: '✓', Contradicted: '×', Weak: '△', Unproven: '?' };
export function Verdict({ claim }: { claim: Claim }) {
  return (
    <span className={'badge ' + claim.verdict}>
      <span aria-hidden="true">{symbols[claim.verdict]}</span> {claim.verdict}
    </span>
  );
}
export function History({ records }: { records: Receipt[] }) {
  const [query, setQuery] = useState('');
  const [source, setSource] = useState('');
  const [verdict, setVerdict] = useState('');
  const rows = filter(records, query, source, verdict);
  function clear() {
    setQuery('');
    setSource('');
    setVerdict('');
  }
  return (
    <>
      <h1>Receipt history</h1>
      <p className="lead">
        Compare PR #3 at ten units with PR #4 at eleven. Only the ten-unit
        assertion catches the old defect. Local demonstrations use recorded
        Vitest results. Synthetic examples use stipulated outcomes.
      </p>
      {!records.length ? (
        <p role="status">No receipts have been published yet.</p>
      ) : (
        <>
          <h2>Local pilots</h2>
          <div className="demo-links">
            <a className="action" href="#/coverage-gap">
              Explore the coverage gap demo →
            </a>
            <a className="action" href="#/surviving-mutant">
              Inspect a surviving mutation →
            </a>
          </div>
          <div className="filters">
            <label>
              Search
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Claim, case or quantity"
              />
            </label>
            <label>
              Provenance
              <select
                value={source}
                onChange={(e) => setSource(e.target.value)}
              >
                <option value="">All sources</option>
                {Object.entries(labels).map(([key, name]) => (
                  <option key={key} value={key}>
                    {name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Verdict
              <select
                value={verdict}
                onChange={(e) => setVerdict(e.target.value)}
              >
                <option value="">All verdicts</option>
                {verdicts.options.map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
            </label>
            <button onClick={clear}>Clear filters</button>
          </div>
          <p role="status" className="summary">
            Matching claims · {rows.length} &nbsp; Receipts ·{' '}
            {new Set(rows.map((r) => r.receipt.id)).size}
          </p>
          {!rows.length ? (
            <p>No filter matches. Clear filters or try a different search.</p>
          ) : (
            <div className="panel list">
              {records.map((r) => {
                const claims = rows.filter((row) => row.receipt === r);
                if (!claims.length) return null;
                return (
                  <section key={r.id}>
                    <div className="row">
                      <h2>
                        <a href={link(r)}>{r.id}</a>
                      </h2>
                      <span className={'origin ' + r.source}>
                        {labels[r.source]}
                      </span>
                    </div>
                    {claims.map(({ claim: c }) => (
                      <div className="claim" key={c.id}>
                        <div>
                          <a href={link(r, c)}>{c.excerpt}</a>
                          <small>
                            {r.source === 'hosted' && <>PR #{r.pr} · </>}
                            {c.caseId} · {c.quantity} units · Expected{' '}
                            {money(c.expected)}
                          </small>
                        </div>
                        <Verdict claim={c} />
                      </div>
                    ))}
                  </section>
                );
              })}
            </div>
          )}
        </>
      )}
    </>
  );
}
