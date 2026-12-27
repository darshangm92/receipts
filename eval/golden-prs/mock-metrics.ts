import { readFileSync } from 'node:fs';
import { evaluateExtraction } from '../../packages/cli/src/extraction.ts';
import { recorded } from '../../packages/core/src/claims/extraction.ts';
import { ratio } from './audit.ts';

export async function mockMetrics() {
  const load = (name: string): unknown =>
    JSON.parse(readFileSync('evidence/p5/' + name + '.json', 'utf8'));
  const output = await evaluateExtraction(
    load('source'),
    recorded('mock', load('recording')),
    readFileSync('evidence/p3/boundary/receipt.json', 'utf8'),
  );
  const oracle = [
    [
      'title',
      0,
      63,
      'Fix the price for 10 units to 90000 paise in test boundary/ten.',
      'fix',
      'boundary/ten',
    ],
    [
      'body',
      0,
      83,
      'Test boundary/ten detects the old defect for quantityTotal(10) with expected 90000.',
      'detection',
      'boundary/ten',
    ],
  ];
  const expected = new Set(oracle.map((x) => JSON.stringify(x)));
  let hits = 0;
  for (const c of output.claims) {
    const e = c.examples[0];
    if (
      e?.target === 'src/pricing.ts#quantityTotal' &&
      e.args[0] === 10 &&
      e.expected === 90000 &&
      c.refs.length === 1 &&
      expected.delete(
        JSON.stringify([
          c.source,
          c.start,
          c.end,
          c.excerpt,
          c.type,
          c.refs[0],
        ]),
      )
    )
      hits++;
  }
  return {
    mode: 'offline mock',
    precision: ratio(hits, output.claims.length),
    recall: ratio(hits, oracle.length),
    f1: ratio(2 * hits, oracle.length + output.claims.length),
    requests: 1,
    refusals: Number(output.extraction.errors.includes('REFUSAL')),
    schemaErrors: Number(output.extraction.errors.includes('INVALID_SCHEMA')),
    status: output.extraction.status,
    liveModel: null,
    billedTokens: null,
    billedCost: null,
  };
}
