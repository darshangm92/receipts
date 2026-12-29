import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import base from './vitest.config.mjs';

// The parent creates and verifies this plan and the exact input files.
// Mutant activation is local to one test worker, never inherited via env.
const { active, test } = JSON.parse(readFileSync('plan.json', 'utf8'));
const files = [test, 'src/pricing.ts', 'src/freight.ts'];
const observe = {
  name: 'receipts-mutation-observation',
  enforce: 'pre',
  transform(code, id) {
    const index = files.findIndex((file) => resolve(file) === resolve(id));
    if (index < 0) return;
    writeFileSync(
      'loaded-' + index + '.txt',
      createHash('sha256').update(code).digest('hex'),
      { flag: 'wx' },
    );
    if (index !== 0) return;
    const assertion =
      /expect\((quantityTotal|freight)\((\d+)\)\)\.toBe\((\d+)\);/g;
    const observed = code.replace(
      assertion,
      (_, target, input, expected) =>
        `expect(record("${target}",${input},${expected},${target}(${input}))).toBe(${expected});`,
    );
    return `
import { writeFileSync } from 'node:fs';
const state = globalThis.__stryker__ ??= {};
state.activeMutant = ${JSON.stringify(active)};
state.hitCount = 0;
state.hitLimit = 1;
function record(target, input, expected, actual) {
  const {activeMutant,hitCount,mutantCoverage} = state;
  writeFileSync(target + '.json', JSON.stringify({
    target,input,expected,actual,active:activeMutant,hits:hitCount,
    covered:mutantCoverage?.static ?? {}
  }), { flag: 'wx' });
  return actual;
}
${observed}`;
  },
};
export default {
  ...base,
  plugins: [observe],
  test: { ...base.test, include: [test] },
};
