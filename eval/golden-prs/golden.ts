import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { z } from 'zod';
import { verifyFreeze, validatePartition } from '../../scripts/check-labels.ts';
import { evaluate } from '../../packages/core/src/evaluate.ts';
import { replay } from '../../packages/core/src/evidence/replay.ts';
import { Example } from '../../packages/core/src/claims/explicit.ts';
import { Failure } from '../../packages/core/src/runners/attempts.ts';
import {
  Case,
  Label,
  metrics,
  normalizeReceipt,
  type Sample,
  type Row,
} from './audit.ts';
import { simulate } from './premises.ts';
import { assessPremise } from './exclusions.ts';
import { packetControl } from './second-target.ts';
import { mockMetrics } from './mock-metrics.ts';
import type { Trace } from './metrics.ts';

const root = 'evidence/evaluation',
  outputs = root + '/corrective',
  inputs = 'eval/golden-prs';
const read = (p: string): unknown => JSON.parse(readFileSync(p, 'utf8'));
const save = (p: string, v: unknown) =>
  writeFileSync(p, JSON.stringify(v, null, 2) + '\n', { flag: 'wx' });
const hash = (s: string | Buffer) =>
  createHash('sha256').update(s).digest('hex');
const freeze = z
  .strictObject({
    revision: z.string().regex(/^[0-9a-f]{40}$/),
    files: z.record(z.string(), z.string().regex(/^[0-9a-f]{64}$/)),
  })
  .parse(read(outputs + '/freeze.json'));
function verifyRules() {
  verifyFreeze();
  execFileSync('git', ['merge-base', '--is-ancestor', freeze.revision, 'HEAD']);
  for (const [path, expected] of Object.entries(freeze.files))
    if (hash(readFileSync(path)) !== expected)
      throw new Error('FROZEN_IMPLEMENTATION_DRIFT');
}
const value = z.union([
  z.int().nonnegative(),
  z.tuple([z.int().nonnegative(), z.int().nonnegative()]),
  Failure,
  z.null(),
]);
const facts = z.record(
  z.string(),
  z.strictObject({
    examples: z.array(z.array(Example)),
    probes: z.array(
      z.tuple([
        z.union([Example, z.literal('symbol'), z.literal('literal')]),
        value,
        value,
      ]),
    ),
    excluded: z.enum(['ambiguous', 'stale', 'unsupported', 'none']),
    note: z.string().min(1),
  }),
);
function reserved(row: Row, data: z.infer<typeof facts>) {
  const fact = data[row.id];
  if (!fact) throw new Error('MISSING_TRANSCRIPTION');
  return assessPremise(row, fact);
}
function directory() {
  const parent = outputs + '/history';
  mkdirSync(parent, { recursive: true });
  for (let id = 1; id < 10000; id++) {
    const path = join(parent, 'run-' + String(id).padStart(4, '0'));
    try {
      mkdirSync(path);
      return path;
    } catch (e) {
      if (!(e instanceof Error && 'code' in e && e.code === 'EEXIST')) throw e;
    }
  }
  throw new Error('HISTORY_LIMIT');
}
async function evaluateAll() {
  verifyRules();
  const path = directory();
  save(join(path, 'start.json'), {
    started: new Date().toISOString(),
    baseRevision: freeze.revision,
    rulesManifestSha256: hash(readFileSync(outputs + '/freeze.json')),
    configuration: 'P7-corrective-1',
    node: process.versions.node,
  });
  const cases = {
    development: Case.array().parse(read(inputs + '/cases/development.json')),
    reserved: Case.array().parse(read(inputs + '/holdout/cases.json')),
  };
  const bytes = readFileSync(root + '/reserved-facts.json');
  const factsDigest = hash(bytes);
  if (
    readFileSync(root + '/reserved-facts.sha256', 'utf8').trim() !== factsDigest
  )
    throw new Error('TRANSCRIPTION_DRIFT');
  const observations = facts.parse(JSON.parse(bytes.toString('utf8')));
  const predictions: { development: Trace[]; reserved: Trace[] } = {
    development: [],
    reserved: [],
  };
  const normalized: unknown[] = [];
  const samples: { development: Sample[]; reserved: Sample[] } = {
    development: [],
    reserved: [],
  };
  for (const partition of ['development', 'reserved'] as const) {
    for (const row of cases[partition]) {
      const began = performance.now();
      let status: Sample['status'] = 'completed';
      try {
        const live =
          partition === 'development' &&
          (row.id === 'boundary' || row.id === 'already-green');
        const raw = live
          ? await evaluate({ version: 1, scenario: row.id })
          : partition === 'development'
            ? simulate(row)
            : reserved(row, observations);
        const { input, source, assessment } = replay(JSON.stringify(raw));
        if (
          !isDeepStrictEqual(
            input.declarations.claims.map((c) => [c.id, c.type, c.excerpt]),
            row.claims.map((c) => [c.id, c.type, c.text]),
          )
        )
          throw new Error('SOURCE_DRIFT');
        predictions[partition].push({ id: row.id, source, assessment });
        normalized.push({
          partition,
          id: row.id,
          receipt: 'run' in raw ? normalizeReceipt(raw) : raw,
          assessment,
        });
      } catch (e) {
        status =
          e instanceof Error && e.message === 'TIMEOUT'
            ? 'timeout'
            : e instanceof Error && e.message === 'CANCELLED'
              ? 'cancelled'
              : 'failed';
        normalized.push({
          partition,
          id: row.id,
          status,
          diagnostic:
            e instanceof Error && /^[A-Z_]{1,64}$/.test(e.message)
              ? e.message
              : 'ASSESSMENT_FAILED',
        });
      }
      samples[partition].push({
        id: row.id,
        status,
        milliseconds: performance.now() - began,
      });
    }
  }
  const second = packetControl(),
    mock = await mockMetrics();
  normalized.push({ second, mock });
  const digest = hash(JSON.stringify(normalized));
  const normalizedPath = join(outputs, 'normalized-' + digest + '.json');
  if (existsSync(normalizedPath)) {
    if (!isDeepStrictEqual(read(normalizedPath), normalized))
      throw new Error('ARCHIVE_DRIFT');
  } else save(normalizedPath, normalized);
  save(join(path, 'predictions.json'), { digest, samples });
  // First label access comes after predictions, normalization and durable archival.
  const dev = Label.array().parse(read(inputs + '/labels/development.json')),
    hold = Label.array().parse(read(inputs + '/holdout/labels.json'));
  validatePartition(cases.development, dev, 18);
  validatePartition(cases.reserved, hold, 6);
  validatePartition(
    [...cases.development, ...cases.reserved],
    [...dev, ...hold],
    24,
  );
  const development = metrics(
    predictions.development,
    dev,
    samples.development,
  );
  const held = metrics(predictions.reserved, hold, samples.reserved);
  const combined = metrics(
    [...predictions.development, ...predictions.reserved],
    [...dev, ...hold],
    [...samples.development, ...samples.reserved],
  );
  const pass =
    !combined.mismatches.length &&
    !combined.unexpected.length &&
    combined.reliability.completed.value === 1 &&
    second.pass &&
    mock.f1.value === 1;
  const summary = {
    version: 1,
    digest,
    pass,
    development,
    reserved: held,
    combined,
    secondTarget: {
      pass: second.pass,
      attempts: second.assessment.evidence.length,
    },
    mock,
  };
  save(join(path, 'score.json'), summary);
  console.log(
    path,
    pass ? 'PASS' : 'WITHHELD',
    combined.agreement.numerator + '/' + combined.claims,
    'verdicts;',
    combined.mismatches.length,
    'complete-row mismatches;',
    digest,
  );
  return { pass, digest, path };
}
const args = process.argv.slice(2);
if (!args.length) {
  if (!(await evaluateAll()).pass) process.exitCode = 1;
} else if (isDeepStrictEqual(args, ['--runs', '3'])) {
  const baseline = z
    .object({ digest: z.string() })
    .parse(read(outputs + '/history/run-0001/predictions.json'));
  const runs = [];
  for (let i = 0; i < 3; i++) runs.push(await evaluateAll());
  const equal = runs.every((r) => r.digest === baseline.digest);
  save(join(runs[2]?.path ?? '', 'repeat.json'), {
    reference: 'run-0001',
    baseline: baseline.digest,
    equal,
    runs,
  });
  console.log('Normalized equality against first evaluation:', equal);
  if (!equal || runs.some((r) => !r.pass)) process.exitCode = 1;
} else throw new Error('INVALID_ARGUMENT');
