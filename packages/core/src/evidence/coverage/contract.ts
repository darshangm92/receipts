import { coveragePins } from './pins.ts';
import { z } from 'zod';
import { hash, sha, selected } from '../../contracts/records.ts';
import { pins } from '../profile.ts';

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
              ? f.mapping !== 'verified' && f.mapping !== 'not applicable'
              : f.mapping === 'verified' || f.mapping === 'incomplete')),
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
    : unknown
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
      (m.status !== 'unavailable' || m.files.every(failed))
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
    measurement: Measurement,
    comparison: z.strictObject({
      additionalTest: z.literal('wholesale shipping'),
      testSha256: z.literal(coveragePins.suite),
      measurement: Measurement,
    }),
  })
  .refine((c) => {
    const files = c.measurement.files;
    const other = c.comparison.measurement.files;
    return (
      files.length === 2 &&
      other.length === files.length &&
      files.every((f, i) => {
        const b = other[i];
        // Bind both groups to the reviewed head hunks, independent of hit counts.
        const start = i === 0 ? 1 : 6;
        const end = i === 0 ? 4 : 10;
        return (
          b &&
          f.deleted === (i === 0 ? 0 : 1) &&
          f.lines.length === end - start + 1 &&
          f.path === (i === 0 ? 'src/freight.ts' : 'src/pricing.ts') &&
          f.sourceSha256 ===
            (i === 0 ? coveragePins.freight : coveragePins.gap) &&
          f.path === b.path &&
          f.sourceSha256 === b.sourceSha256 &&
          f.previous === null &&
          b.previous === null &&
          f.deleted === b.deleted &&
          f.lines.length === b.lines.length &&
          f.lines.every(
            (l, j) =>
              l.number === start + j &&
              l.number === b.lines[j]?.number &&
              (l.state === 'excluded') === (b.lines[j]?.state === 'excluded'),
          )
        );
      })
    );
  });
export type Coverage = z.infer<typeof Coverage>;
