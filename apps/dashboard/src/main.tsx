import { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Quote, money } from '../../../fixtures/mini-cpq/src/Quote.tsx';
import { History, link, Verdict } from './History.tsx';
import { Details } from './Details.tsx';
import { CoverageDemo } from './Coverage.tsx';
import { MutationDemo } from './Mutation.tsx';
import { matches, labels, type Receipt } from './ledger.ts';
import { load, LoadError } from './load.ts';
import './style.css';

const root = new URL(import.meta.env.BASE_URL + 'ledger/', location.origin);
const route = () =>
  location.hash.slice(1) ||
  (import.meta.env.MODE === 'dashboard' ? '/receipts' : '/');
type State = Receipt[] | LoadError | null;

function Evidence({ data, quantity }: { data: State; quantity: number }) {
  if (!data || data instanceof LoadError) return null;
  const rows = matches(data, quantity);
  if (!rows.length)
    return <p>No matching test receipt for {quantity} units.</p>;
  return (
    <>
      <h2>Regression evidence</h2>
      <p>
        Compare the same test before and after the change. Changing the quote
        looks up saved observations. It doesn’t run tests.
      </p>
      {rows.map(({ receipt, claim }) => (
        <div className="match" key={receipt.id + '/' + claim.id}>
          <div className="row">
            <span className={'origin ' + receipt.source}>
              {labels[receipt.source]}
            </span>
            <Verdict claim={claim} />
          </div>
          <p>
            {receipt.source === 'hosted' && (
              <strong>PR #{receipt.pr} · </strong>
            )}
            {claim.excerpt}
          </p>
          <div className="comparison">
            {(['base', 'head'] as const).map((side) => {
              const values = new Set(
                claim.observations
                  .filter((o) => o.side === side)
                  .map((o) => o.actual),
              );
              return (
                <div key={side}>
                  <span>{side === 'base' ? 'Base' : 'Head'}</span>
                  <strong>
                    {values.size === 1
                      ? money(Math.min(...values))
                      : values.size
                        ? 'Varied'
                        : 'Unavailable'}
                  </strong>
                </div>
              );
            })}
          </div>
          <a className="action" href={link(receipt, claim)}>
            Inspect {receipt.source} {quantity}-unit claim{' '}
            <span aria-hidden="true">→</span>
          </a>
        </div>
      ))}
    </>
  );
}

function Ledger({ path, data }: { path: string; data: Receipt[] }) {
  if (path === '/coverage-gap') return <CoverageDemo />;
  if (path === '/surviving-mutant') return <MutationDemo />;
  if (path === '/receipts') return <History records={data} />;
  const params = /^\/receipts\/([a-z0-9-]{1,48})(?:\/([a-z0-9-]{1,48}))?$/.exec(
    path,
  );
  const receipt = data.find((r) => r.id === params?.[1]);
  const claim = receipt?.claims.find((c) => c.id === params?.[2]);
  if (!receipt || (params?.[2] && !claim))
    return (
      <>
        <h1>
          {!params
            ? 'Page not found'
            : !receipt
              ? 'Receipt not found'
              : 'Claim not found'}
        </h1>
        <p>The requested item is missing from this ledger.</p>
        <a href="#/receipts">Browse receipt history</a>
      </>
    );
  return (
    <Details
      key={receipt.id + '/' + claim?.id}
      receipt={receipt}
      claim={claim}
    />
  );
}
function App() {
  const [path, setPath] = useState(route);
  const [raw, setRaw] = useState('10');
  const [data, setData] = useState<State>(null);
  const [retry, setRetry] = useState(0);
  const main = useRef<HTMLElement>(null);
  const quote = path === '/';
  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);
    load(root, controller.signal)
      .then(setData, (error: unknown) => {
        setData(error instanceof LoadError ? error : new LoadError('network'));
      })
      .finally(() => clearTimeout(timer));
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [retry]);
  useEffect(() => {
    function navigate() {
      setPath(route());
      main.current?.focus();
      window.scrollTo(0, 0);
    }
    window.addEventListener('hashchange', navigate);
    return () => window.removeEventListener('hashchange', navigate);
  }, []);
  return (
    <>
      <header>
        <div className="bar">
          <a className="brand" href="#/">
            <span aria-hidden="true" className="mark" />
            Receipts
          </a>
          <nav aria-label="Main">
            <a href="#/" aria-current={quote ? 'page' : undefined}>
              Quote calculator
            </a>
            <a href="#/receipts" aria-current={!quote ? 'page' : undefined}>
              Receipt history
            </a>
          </nav>
        </div>
      </header>
      <main ref={main} tabIndex={-1}>
        {quote && (
          <Quote
            raw={raw}
            setRaw={setRaw}
            evidence={(quantity) => (
              <Evidence data={data} quantity={quantity} />
            )}
          />
        )}
        {data instanceof LoadError ? (
          <div className="error panel" role="alert">
            <p>{data.message}</p>
            <button
              onClick={() => {
                setData(null);
                setRetry(retry + 1);
                main.current?.focus();
              }}
            >
              Retry ledger
            </button>
          </div>
        ) : !data ? (
          <p role="status">Loading receipts…</p>
        ) : (
          !quote && <Ledger path={path} data={data} />
        )}
      </main>
    </>
  );
}
const container = document.getElementById('root');
if (container) createRoot(container).render(<App />);
