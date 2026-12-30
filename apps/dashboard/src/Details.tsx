import { money } from '../../../fixtures/mini-cpq/src/Quote.tsx';
import { labels, type Receipt, type Claim } from './ledger.ts';
import { link, Verdict } from './History.tsx';

const reasons: Record<string, string> = {
  'intended-assertion':
    'At ten units the base misses the discount twice. The same test passes twice on the head. This establishes the fix for this example only.',
  'base-mismatch-head-pass':
    'Both base attempts charged too much at the threshold. Both head attempts matched the expected total.',
  'base-already-green':
    'The test passed on the defective base. At 11 units both rules apply the discount, so the test cannot detect the old defect.',
  'head-mismatch':
    'The head returned a different amount from the expected value.',
  none: 'The stipulated head results match the bounded example.',
  'inconsistent-repeats':
    'Attempts on the same revision returned different amounts.',
  'head-failed': 'The head did not pass the assertion.',
};

function Assertions({ claim }: { claim: Claim }) {
  const attempts = [...new Set(claim.observations.map((o) => o.attempt))].sort(
    (a, b) => a - b,
  );
  return (
    <section className="panel assertions">
      <h2>Assertion results</h2>
      <p>
        <code>{claim.caseId}</code> · {claim.quantity} units · Expected{' '}
        <strong>{money(claim.expected)}</strong>
      </p>
      {attempts.length ? (
        <table>
          <caption>Actual totals by attempt</caption>
          <thead>
            <tr>
              <th scope="col">Attempt</th>
              <th scope="col">Base</th>
              <th scope="col">Head</th>
            </tr>
          </thead>
          <tbody>
            {attempts.map((n) => (
              <tr key={n}>
                <th scope="row">{n}</th>
                {(['base', 'head'] as const).map((side) => {
                  const o = claim.observations.find(
                    (o) => o.attempt === n && o.side === side,
                  );
                  return (
                    <td key={side}>
                      {o ? (
                        <>
                          <strong>{money(o.actual)}</strong>
                          <small className={o.outcome}>
                            {o.outcome === 'pass' ? 'Pass' : 'Mismatch'}
                          </small>
                        </>
                      ) : (
                        <span>Unavailable</span>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <p>No assertion observations. Check status is {claim.status}.</p>
      )}
    </section>
  );
}

function Trace({ receipt: r, claim: c }: { receipt: Receipt; claim: Claim }) {
  return (
    <details>
      <summary>Source and reproduction</summary>
      <dl>
        <dt>Claim</dt>
        <dd>{c.id}</dd>
        <dt>Test</dt>
        <dd>
          {c.caseId} · {c.location}
        </dd>
        <dt>Target</dt>
        <dd>{c.target}</dd>
        <dt>Evidence IDs</dt>
        <dd>{c.evidenceIds.join(', ') || 'Unavailable'}</dd>
        <dt>Rule</dt>
        <dd>
          {c.rule} v{c.ruleVersion} · {c.reason}
        </dd>
        <dt>Check</dt>
        <dd>
          {c.status} · Coverage {r.coverage} · Mutation {r.mutation}
        </dd>
        {r.source === 'local' ? (
          <>
            <dt>Fixture test</dt>
            <dd>
              <a
                href={
                  import.meta.env.BASE_URL + 'ledger/' + r.testDigest + '.txt'
                }
              >
                fixtures/mini-cpq/scenarios/{r.scenario}.ts
              </a>
            </dd>
            <dt>Test SHA-256</dt>
            <dd>{r.testDigest}</dd>
            <dt>Reproduce locally</dt>
            <dd>
              <code>npm run demo -- {r.scenario}</code>
            </dd>
            <dt>Local run</dt>
            <dd>
              {r.run} · Attempt {r.attempt}
            </dd>
          </>
        ) : r.source === 'synthetic' ? (
          <>
            <dt>Replay</dt>
            <dd>
              <code>npm run replay -- evidence/p4/mixed/receipt.json</code>
            </dd>
          </>
        ) : (
          <>
            <dt>Pull request</dt>
            <dd>
              <a
                href={
                  'https://github.com/darshangm92/receipts/pull/' +
                  r.pr +
                  '#issuecomment-' +
                  (r.pr === 3 ? 8217377308 : 8217521036)
                }
              >
                PR #{r.pr} advisory
              </a>
            </dd>
            <dt>Workflow</dt>
            <dd>
              PR #{r.pr} · Run {r.run} · Attempt {r.attempt}
            </dd>
            <dt>Original upload</dt>
            <dd>
              <a
                href={
                  'https://github.com/darshangm92/receipts/actions/runs/' +
                  r.run +
                  '/artifacts/' +
                  (r.pr === 3 ? 18230844346 : 18230024558)
                }
              >
                Actions artifact
              </a>{' '}
              · May expire or require sign-in. The receipt below is public.
            </dd>
            <dt>Artifact SHA-256</dt>
            <dd>{r.artifactDigest}</dd>
            <dt>Hosted evidence</dt>
            <dd>
              <a
                href={
                  'https://github.com/darshangm92/receipts/actions/runs/' +
                  r.run +
                  '/attempts/' +
                  r.attempt
                }
              >
                Workflow attempt
              </a>
              {' · '}
              <a
                href={
                  'https://github.com/darshangm92/receipts/blob/' +
                  r.revisions.head +
                  '/fixtures/mini-cpq/' +
                  c.location.replace(':', '#L')
                }
              >
                Test at PR head
              </a>
              {' · '}
              <a
                href={
                  import.meta.env.BASE_URL +
                  'ledger/' +
                  r.originalDigest +
                  '.receipt.json'
                }
                download
              >
                Download receipt JSON
              </a>
            </dd>
          </>
        )}
        {r.source !== 'synthetic' && (
          <>
            <dt>Base tip</dt>
            <dd>{r.revisions.baseTip}</dd>
            <dt>Merge base</dt>
            <dd>{r.revisions.mergeBase}</dd>
            <dt>Head</dt>
            <dd>{r.revisions.head}</dd>
          </>
        )}
        {r.source !== 'hosted' && (
          <>
            <dt>Original receipt</dt>
            <dd>
              evidence/{r.source === 'synthetic' ? 'p4' : 'p3'}/{r.id}
              /receipt.json
            </dd>
          </>
        )}
        <dt>Receipt SHA-256</dt>
        <dd>{r.originalDigest}</dd>
      </dl>
    </details>
  );
}

export function Details({
  receipt: r,
  claim: c,
}: {
  receipt: Receipt;
  claim: Claim | undefined;
}) {
  return (
    <>
      <div className="crumbs">
        <a href="#/receipts">Receipt history</a> / <a href={link(r)}>{r.id}</a>
        {c && (
          <>
            {' / '}
            <span>{c.id}</span>
          </>
        )}
      </div>
      <div className="row">
        <span className={'origin ' + r.source}>{labels[r.source]}</span>
        <span>Advisory</span>
      </div>
      {c ? (
        <>
          {r.source === 'hosted' && (
            <p className="note">
              PR #{r.pr} · Workflow attempt {r.attempt} · {c.rule} v
              {c.ruleVersion}
            </p>
          )}
          <h1>{c.excerpt}</h1>
          <div className="explanation">
            <Verdict claim={c} />
            <p>
              {Object.hasOwn(reasons, c.reason) ? reasons[c.reason] : c.reason}
            </p>
          </div>
          {r.source === 'synthetic' && (
            <p>
              These outcomes were stipulated. No test ran and no base results
              were supplied.
            </p>
          )}
          <Assertions claim={c} />
          <p>
            <strong>Next step</strong> {c.nextAction}
          </p>
          {r.source === 'local' && (
            <p className="note">
              {r.limitations} No GitHub PR or workflow is associated with this
              fixture.
            </p>
          )}
          {r.source === 'hosted' && (
            <p>
              Each column shows two executions of the same assertion. Coverage
              and mutation were not run on this PR.
            </p>
          )}
          <Trace receipt={r} claim={c} />
          <a className="back" href="#/">
            Back to quote calculator
          </a>
        </>
      ) : (
        <>
          <h1>Receipt {r.id}</h1>
          <p>
            {r.claims.length} {r.claims.length === 1 ? 'claim' : 'claims'} ·
            Receipt v{r.version}
          </p>
          <div className="panel list">
            {r.claims.map((item) => (
              <div className="claim" key={item.id}>
                <div>
                  <a href={link(r, item)}>{item.excerpt}</a>
                  <small>
                    {item.id} · {item.caseId}
                  </small>
                </div>
                <Verdict claim={item} />
              </div>
            ))}
          </div>
        </>
      )}
    </>
  );
}
