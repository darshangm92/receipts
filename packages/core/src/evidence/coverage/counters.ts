import { isDeepStrictEqual } from 'node:util';
import type { ProviderRow } from './map.ts';
import { bounds, type Hunk, type Calls } from './profile.ts';

// Istanbul end columns at end of line serialize as null. The implicit
// else has no source span. Preserve both conventions exactly.
function loc(
  line: number,
  column: number,
  endColumn: number | null = null,
  endLine = line,
) {
  return { start: { line, column }, end: { line: endLine, column: endColumn } };
}
function decision(
  line: number,
  column: number,
  yes: ReturnType<typeof loc>,
  no: ReturnType<typeof loc>,
) {
  return {
    type: 'cond-expr',
    line,
    loc: loc(line, column),
    locations: [yes, no],
  };
}
function condition(line: number, end: number) {
  const at = loc(line, 2, null, end);
  return { type: 'if', line, loc: at, locations: [at, { start: {}, end: {} }] };
}
const freight = {
  fn: {
    name: 'freight',
    line: 2,
    decl: loc(2, 16, 23),
    loc: loc(2, 50, null, 4),
  },
  statements: [loc(3, 2)],
  branches: [decision(3, 9, loc(3, 26, 27), loc(3, 30))],
};
const pricing = {
  fn: {
    name: 'quantityTotal',
    line: 2,
    decl: loc(2, 16, 29),
    loc: loc(2, 56, null, 16),
  },
  statements: [
    loc(3, 2, null, 5),
    loc(4, 4),
    loc(7, 18),
    loc(8, 2, null, 10),
    loc(9, 4),
    loc(11, 16),
    loc(12, 2, null, 14),
    loc(13, 4),
    loc(15, 2),
  ],
  branches: [
    condition(3, 5),
    {
      type: 'binary-expr',
      line: 3,
      loc: loc(3, 6, 53),
      locations: [loc(3, 6, 37), loc(3, 41, 53)],
    },
    decision(7, 18, loc(7, 35, 42), loc(7, 42)),
    condition(8, 10),
    condition(12, 14),
  ],
};

// Validate counts before any boolean reduction. These conservation checks
// apply only to the reviewed loop-free functions and successful calls.
// No expected count is ever written back into a report.
export function integrity(hunk: Hunk, r: ProviderRow, calls: Calls) {
  const { shipping, entries, bulk, tier } = bounds(hunk, calls);
  const profile = shipping ? freight : pricing;
  if (
    entries !== r.f[0] ||
    !isDeepStrictEqual(Object.values(r.fnMap), [profile.fn]) ||
    !isDeepStrictEqual(Object.values(r.statementMap), profile.statements) ||
    !isDeepStrictEqual(
      Object.values(r.s),
      shipping
        ? [entries]
        : // Input guard, throw, initializer, if, assignment, total, guard, throw, return.
          [entries, 0, entries, entries, bulk[0], entries, entries, 0, entries],
    )
  )
    return 'invalid counters';
  // The logical OR counts operand evaluations, not mutually exclusive arms.
  if (
    r.meta.lastBranch !== profile.branches.length ||
    profile.branches.some(
      (_, i) => !Object.hasOwn(r.branchMap, i) || !Object.hasOwn(r.b, i),
    ) ||
    !isDeepStrictEqual(Object.values(r.branchMap), profile.branches) ||
    !isDeepStrictEqual(
      Object.values(r.b),
      shipping
        ? [bulk]
        : [[0, entries], [entries, entries], tier, bulk, [0, entries]],
    )
  )
    return 'branches unavailable';
  return 'verified';
}
