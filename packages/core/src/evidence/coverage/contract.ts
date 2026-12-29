import {
  bounds,
  invocations,
  hunks,
  type Hunk,
  type Calls,
} from './profile.ts';
import { coveragePins } from './pins.ts';
import { z } from 'zod';
import { hash, sha, selected } from '../../contracts/records.ts';
import { declaration, pins } from '../profile.ts';

const count = z.int().nonnegative();
const path = z
  .string()
  .max(200)
  .regex(/^[\w-][\w.-]*(?:\/[\w-][\w.-]*)*$/);
const line = z
  .strictObject({
    number: z.int().positive(),
    state: z.enum(['hit', 'miss', 'excluded', 'unknown']),
    branches: z.array(z.boolean()).max(32).nullable(),
  })
  .refine(
    (l) => l.state === 'hit' || l.state === 'miss' || l.branches === null,
  );
const file = z
  .strictObject({
    path,
    previous: path.nullable(),
    deleted: count,
    sourceSha256: hash,
    mapping: z.enum([
      'verified',
      'missing map',
      'invalid map',
      'invalid counters',
      'branches unavailable',
      'missing file',
      'incomplete',
      'not applicable',
      'runner failed',
      'timeout',
      'invalid report',
    ]),
    lines: z.array(line).max(1000),
  })
  .refine(
    (f) =>
      f.lines.every(
        (l, i) =>
          l.number > (f.lines[i - 1]?.number ?? 0) &&
          (l.state === 'excluded' ||
            (l.state === 'unknown'
              ? f.mapping !== 'verified' &&
                f.mapping !== 'not applicable' &&
                f.mapping !== 'branches unavailable'
              : f.mapping === 'verified' ||
                f.mapping === 'incomplete' ||
                (f.mapping === 'branches unavailable' && l.branches === null))),
      ) &&
      (f.mapping !== 'incomplete' ||
        f.lines.some((l) => l.state === 'unknown')),
  );
export type FileResult = z.infer<typeof file>;
export type Failure = 'runner failed' | 'timeout' | 'invalid report';
const failed = (f: FileResult) =>
  ['runner failed', 'timeout', 'invalid report'].includes(f.mapping);
export function totals(files: FileResult[]) {
  const lines = files.flatMap((f) => f.lines);
  const hits = lines.filter((l) => l.state === 'hit').length;
  const eligible = hits + lines.filter((l) => l.state === 'miss').length;
  const unknown = lines.filter((l) => l.state === 'unknown').length;
  const excluded = lines.length - eligible - unknown;
  const arms = lines.flatMap((l) => l.branches ?? []);
  const status = files.some(failed)
    ? 'unavailable'
    : unknown || files.some((f) => f.mapping === 'branches unavailable')
      ? 'partial'
      : eligible
        ? 'complete'
        : 'not applicable';
  return {
    status,
    hits,
    eligible,
    excluded,
    unknown,
    branchHits: arms.filter(Boolean).length,
    branchTotal: arms.length,
    deleted: files.reduce((n, f) => n + f.deleted, 0),
  };
}
export const Measurement = z
  .strictObject({
    status: z.enum(['complete', 'partial', 'unavailable', 'not applicable']),
    hits: count,
    eligible: count,
    excluded: count,
    unknown: count,
    deleted: count,
    branchHits: count,
    branchTotal: count,
    files: z.array(file).max(32),
  })
  .refine((m) => {
    const t = totals(m.files);
    return (
      new Set(m.files.map((f) => f.path.toLowerCase())).size ===
        m.files.length &&
      Object.entries(t).every(([k, v]) => Reflect.get(m, k) === v) &&
      (m.status !== 'unavailable' ||
        m.files.every((f) => failed(f) && f.mapping === m.files[0]?.mapping))
    );
  });
export type Measurement = z.infer<typeof Measurement>;
export function score(m: Measurement) {
  return m.status === 'complete'
    ? Number(((100 * m.hits) / m.eligible).toFixed(1)) + '%'
    : m.status === 'not applicable'
      ? 'N/A'
      : m.status;
}
export function armScore(m: Measurement) {
  if (m.status === 'partial' || m.status === 'unavailable')
    return 'unavailable';
  return m.branchTotal ? m.branchHits + '/' + m.branchTotal : 'N/A';
}

// Compare each group against the source inventory, even if both groups
// agree. A missing report cannot change the scope of the head diff.
function matches(f: FileResult, h: Hunk, calls: Calls) {
  const { shipping, entries, bulk, tier } = bounds(h, calls);
  if (
    f.path !== h.path ||
    f.previous !== null ||
    f.sourceSha256 !== h.source ||
    f.deleted !== h.deleted ||
    f.lines.length !== h.kinds.length ||
    f.mapping === 'not applicable'
  )
    return false;
  const valid = f.lines.every((l, i) => {
    const kind = h.kinds[i];
    if (l.number !== h.first + i) return false;
    if (kind === 'excluded') return l.state === 'excluded';
    if (l.state === 'excluded') return false;
    // Only reject infeasible credit. Never infer an observed hit from a bound.
    if (l.state === 'hit' && (!entries || (kind === 'statement' && !bulk[0])))
      return false;
    const arms = shipping || l.number === 8 ? bulk : tier;
    if (l.branches?.some((hit, k) => hit && !arms[k])) return false;
    if (
      l.state === 'unknown' ||
      f.mapping === 'branches unavailable' ||
      kind === 'statement'
    )
      return l.branches === null;
    return (
      l.branches?.length === 2 &&
      l.branches.some(Boolean) === (l.state === 'hit')
    );
  });
  if (!valid) return false;
  // The body of this if is exactly one assignment.
  if (h.path === 'src/pricing.ts') {
    const then = f.lines[2]?.branches?.[0],
      body = f.lines[3]?.state;
    if (then !== undefined && body !== 'unknown' && then !== (body === 'hit'))
      return false;
  }
  return true;
}
function covers(selected: Measurement, broad: Measurement) {
  return (
    [selected, broad].every(
      (m, group) =>
        m.files.length === hunks.length &&
        m.files.every((f, i) => {
          const h = hunks[i];
          return (
            h &&
            matches(
              f,
              h,
              invocations(group === 1, declaration('boundary').input),
            )
          );
        }),
    ) &&
    selected.files.every((f, i) =>
      f.lines.every((l, j) => {
        const other = broad.files[i]?.lines[j];
        if (!other || other.state === 'unknown') return true;
        if (l.state === 'hit' && other.state !== 'hit') return false;
        return (
          !l.branches ||
          !other.branches ||
          l.branches.every((hit, k) => !hit || other.branches?.[k])
        );
      }),
    )
  );
}
const selectedHash = z.literal(pins.boundary);
const selectedGroup = Measurement.safeExtend({
  group: z.literal('selected'),
  tests: z.tuple([selectedHash]),
});
const broaderGroup = Measurement.safeExtend({
  group: z.literal('broader'),
  tests: z.tuple([selectedHash, z.literal(coveragePins.suite)]),
});
export const Coverage = z
  .strictObject({
    version: z.literal(1),
    collector: z.literal('vitest-v8@4.1.12'),
    mapVersion: z.literal(3),
    config: z.literal(coveragePins.measure),
    adapter: z.literal(coveragePins.provider),
    installation: z.literal(coveragePins.install),
    head: sha,
    mergeBase: sha,
    claimId: z.literal('boundary-1'),
    selected: z.tuple([
      z.strictObject({
        caseId: z.literal('boundary/ten'),
        path: z.literal(selected),
        blob: sha,
        testSha256: z.literal(pins.boundary),
      }),
    ]),
    measurement: selectedGroup,
    comparison: z.strictObject({
      additionalTest: z.literal('wholesale shipping'),
      testSha256: z.literal(coveragePins.suite),
      measurement: broaderGroup,
    }),
  })
  .refine((c) => covers(c.measurement, c.comparison.measurement));
export type Coverage = z.infer<typeof Coverage>;
