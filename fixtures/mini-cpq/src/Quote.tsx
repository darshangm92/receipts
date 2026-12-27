import { useState, type ReactNode } from 'react';
import { quantityTotal } from './pricing.ts';
import { bundleDiscount, combinedTotal, roundedTotal } from './policies.ts';

const currency = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 });
export function money(paise: number) {
  const whole = BigInt(paise) / 100n;
  const fraction = paise % 100;
  return (
    '₹' +
    currency.format(whole) +
    (fraction ? '.' + String(fraction).padStart(2, '0') : '')
  );
}
function calculate(raw: string) {
  if (!/^[0-9]+$/.test(raw) || Number(raw) < 1)
    return { error: 'Enter a whole number of units, 1 or more.' };
  try {
    return { total: quantityTotal(Number(raw)) };
  } catch (error) {
    if (!(error instanceof RangeError)) throw error;
    return { error: 'Quantity or total is too large. Enter fewer units.' };
  }
}

type QuoteProps = {
  evidence: (quantity: number) => ReactNode;
  raw: string;
  setRaw: (raw: string) => void;
};
function Quantity({ evidence, raw, setRaw }: QuoteProps) {
  const { error, total } = calculate(raw);
  const quantity = Number(raw);
  return (
    <>
      <div className="workspace">
        <div className="panel quote">
          <div>
            <label htmlFor="units">Quantity</label>
            <div className="inputRow">
              <input
                id="units"
                inputMode="numeric"
                autoComplete="off"
                value={raw}
                aria-invalid={!!error}
                aria-describedby={error ? 'invalid' : undefined}
                onChange={(e) => setRaw(e.target.value)}
              />
              <button onClick={() => setRaw('10')}>Reset</button>
            </div>
            <div
              className="presets"
              aria-label="Example quantities"
              role="group"
            >
              {[9, 10, 11].map((n) => (
                <button
                  key={n}
                  aria-pressed={n === quantity && !error}
                  onClick={() => setRaw(String(n))}
                >
                  {n} units <small>{money(quantityTotal(n))}</small>
                </button>
              ))}
            </div>
          </div>
          <div className="total" role="status" aria-label="Quote total">
            <span>Quote total</span>
            {total === undefined ? (
              <p id="invalid" className="error">
                {error}
              </p>
            ) : (
              <>
                <strong>{money(total)}</strong>
                <span>
                  {money(total / quantity)} per unit ·{' '}
                  {total / quantity === 9000 ? '10% discount' : 'Full price'}
                </span>
              </>
            )}
          </div>
        </div>
        <div className="panel evidence" aria-live="polite">
          {error
            ? 'Enter a valid quantity to look up evidence.'
            : evidence(quantity)}
        </div>
      </div>
    </>
  );
}
function Bundle() {
  const [parent, setParent] = useState(false);
  const [accessory, setAccessory] = useState(false);
  return (
    <>
      <h2>Bundle eligibility</h2>
      <p>Both products must be selected for 10% off the ₹20 accessory.</p>
      <div className="choices">
        <label>
          <input
            type="checkbox"
            checked={parent}
            onChange={(e) => setParent(e.target.checked)}
          />{' '}
          Parent product
        </label>
        <label>
          <input
            type="checkbox"
            checked={accessory}
            onChange={(e) => setAccessory(e.target.checked)}
          />{' '}
          Accessory
        </label>
      </div>
      <output>
        Discount <strong>{money(bundleDiscount(parent, accessory))}</strong>
      </output>
    </>
  );
}

export function Quote(props: QuoteProps) {
  const [scenario, setScenario] = useState('Quantity tier');
  return (
    <>
      <h1>Quote calculator</h1>
      <p className="lead">
        Receipts checks PR claims against tests on both revisions. A passing
        test can miss the original bug.
      </p>
      <div className="tabs" role="group" aria-label="Pricing scenario">
        {['Quantity tier', 'Bundle', 'Combined', 'Rounding'].map((name) => (
          <button
            key={name}
            aria-pressed={name === scenario}
            onClick={() => setScenario(name)}
          >
            {name}
          </button>
        ))}
      </div>
      {scenario === 'Quantity tier' ? (
        <>
          <div className="intro">
            <h2>10% off from 10 units</h2>
            <p>
              The old rule required more than 10 units. Both versions discount
              11, so only the test at 10 catches the boundary error.
            </p>
          </div>
          <Quantity {...props} />
        </>
      ) : (
        <div className="panel example">
          {scenario === 'Bundle' ? (
            <Bundle />
          ) : scenario === 'Combined' ? (
            <>
              <h2>Sequential discounts</h2>
              <p>Take 10% off ₹1,000, then 5% off the remaining ₹900.</p>
              <output>
                ₹1,000 → ₹900 → <strong>{money(combinedTotal(100000))}</strong>
              </output>
              <p>
                Adding the rates would take 15% off the original price and
                incorrectly give ₹850.
              </p>
            </>
          ) : (
            <>
              <h2>Round once, at the end</h2>
              <p>
                Three units at 5 paise each cost 15 paise. After 10% off, 13.5
                paise rounds up.
              </p>
              <output>
                13.5 paise → <strong>{roundedTotal(3, 5)} paise</strong> (
                {money(roundedTotal(3, 5))})
              </output>
              <p>
                Truncating gives 13 paise. Rounding each unit first gives 15
                paise.
              </p>
            </>
          )}
          <p className="note">No matching receipt for this scenario.</p>
        </div>
      )}
    </>
  );
}
