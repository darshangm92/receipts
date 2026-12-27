import type { Example } from '../../packages/core/src/claims/explicit.ts';
import type { Event, Test } from '../../packages/core/src/runners/attempts.ts';
import { stipulated } from '../../packages/core/src/evidence/replay.ts';

// Hand transcriptions of the development premises, with no decisions or mappings.
// Expand a stipulated stable result into two slots. These are never live runs.
const quantity = (units: number, total: number): Example => ({
  target: 'src/pricing.ts#quantityTotal',
  args: [units],
  expected: total,
});
const nine = quantity(9, 90000),
  ten = quantity(10, 90000),
  eleven = quantity(11, 99000);
const parent: Example = {
  target: 'src/policies.ts#bundleDiscount',
  args: [true, false],
  expected: 0,
};
const accessory: Example = { ...parent, args: [false, true] };
const combined: Example = {
  target: 'src/policies.ts#combinedTotal',
  args: [100000],
  expected: 85500,
};
const half: Example = {
  target: 'src/policies.ts#roundedTotal',
  args: [3, 5],
  expected: 14,
};

type Result =
  | number
  | [number, number]
  | Extract<Event, { kind: 'error' }>['failure']
  | null;
type Probe = [Example | 'literal' | 'symbol', Result, Result];
export type Premise = {
  examples: Example[][];
  controls?: Example[];
  probes: Probe[];
};
const premises: Record<string, Premise> = {
  vacuous: { examples: [[ten]], probes: [['literal', null, null]] },
  unrelated: { examples: [[accessory]], probes: [[nine, null, null]] },
  'line-gap': { examples: [[parent, accessory]], probes: [[parent, null, 0]] },
  survivor: {
    examples: [[ten]],
    controls: [eleven],
    probes: [[eleven, 99000, 99000]],
  },
  misleading: { examples: [[combined]], probes: [['symbol', null, null]] },
  unsupported: { examples: [[]], probes: [] },
  partial: {
    examples: [[]],
    probes: [
      [nine, null, 90000],
      [ten, null, 'skip'],
    ],
  },
  'direct-conflict': {
    examples: [[combined]],
    probes: [[combined, null, 85000]],
  },
  feature: { examples: [[half]], probes: [[half, 'missing-api', 14]] },
  refactor: { examples: [[parent]], probes: [[parent, 0, 0]] },
  docs: { examples: [[]], probes: [] },
  flaky: { examples: [[ten]], probes: [[ten, 100000, [90000, 100000]]] },
  infra: { examples: [[combined]], probes: [[combined, 'crash', 'crash']] },
  mixed: {
    examples: [[nine], [ten]],
    probes: [
      [nine, null, 90000],
      [ten, null, 100000],
    ],
  },
  'missing-api': { examples: [[half]], probes: [[half, 'missing-api', 14]] },
  setup: { examples: [[parent]], probes: [[parent, 'setup', 0]] },
};
function probe(id: string, [call, base, head]: Probe): Test {
  const title = id.split('/')[1];
  if (!title) throw new Error('MISSING_TITLE');
  let imports = '',
    assertion = 'expect(90000).toBe(90000);';
  if (call === 'symbol') {
    imports = "import { currency } from '../src/display.ts';\n";
    assertion = "expect(currency).toBe('\u20b9');";
  } else if (call !== 'literal') {
    const [path, name] = call.target.split('#');
    imports = 'import { ' + name + " } from '../" + path + "';\n";
    assertion =
      'expect(' +
      name +
      '(' +
      call.args.join(', ') +
      ')).toBe(' +
      call.expected +
      ');';
  }
  const after =
    "import { expect, it } from 'vitest';\n" +
    imports +
    "\nit('" +
    title +
    "', () => {\n  " +
    assertion +
    '\n});\n';
  function attempts(value: Result): Event[] {
    if (value === null) return [];
    if (typeof value === 'string')
      return [1, 2].map(() => ({ kind: 'error', failure: value }));
    if (typeof call === 'string') throw new Error('INVALID_PREMISE');
    return (Array.isArray(value) ? value : [value, value]).map((actual) => ({
      kind: 'assertion',
      call,
      actual,
      expected: call.expected,
      outcome: actual === call.expected ? 'pass' : 'mismatch',
    }));
  }
  return {
    id,
    title,
    path: 'scenarios/' + title + '.test.ts',
    before: null,
    after,
    base: attempts(base),
    head: attempts(head),
    defectiveBase: false,
  };
}

export type InputRow = {
  id: string;
  claims: { id: string; type: string; text: string }[];
  caseRefs: string[];
};
export function simulate(row: InputRow) {
  return simulateFacts(row, premises[row.id]);
}
export function simulateFacts(row: InputRow, p: Premise | undefined) {
  if (
    !p ||
    p.examples.length !== row.claims.length ||
    p.probes.length !== row.caseRefs.length
  )
    throw new Error('PREMISE_DRIFT');
  let body = '';
  const claims = row.claims.map(({ id, type, text }, i) => {
    const start = body.length;
    body += text + '\n';
    return {
      id,
      type,
      source: 'body',
      excerpt: text,
      start,
      end: start + text.length,
      examples: p.examples[i],
      controls: p.controls ?? [],
      refs: row.caseRefs,
    };
  });
  const tests = row.caseRefs.map((id, i) => {
    const spec = p.probes[i];
    if (!spec) throw new Error('MISSING_PROBE');
    return probe(id, spec);
  });
  return stipulated({
    version: 1,
    declarations: { version: 1, complete: true, title: '', body, claims },
    tests,
  });
}
