import { z } from 'zod';
import { mkdirSync, writeFileSync, realpathSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { allocate } from '../../../../../scripts/scratch.ts';
import { digest, regular, verifyFiles, inputs } from '../../git/files.ts';
import { execute, type Limits } from '../../runners/process.ts';
import {
  groups,
  config,
  generator,
  switched,
  pricing,
  freight,
  same,
  inventory,
  type Group,
} from './profile.ts';
import {
  Call,
  consistent,
  runId,
  Trial,
  type Run,
  type Failure,
} from './observations.ts';
import { verifyEngine, ranges as approvedRanges } from './engine.ts';
type Files = Record<string, Buffer>;
export type Budget = {
  deadline: number;
  signal: AbortSignal | undefined;
  timeoutMs: number;
};
export function budget(limits: Limits, ms = 300000): Budget {
  const timeoutMs = limits.timeoutMs ?? 30000;
  if (
    !Number.isInteger(ms) ||
    ms < 0 ||
    ms > 300000 ||
    !Number.isInteger(timeoutMs) ||
    timeoutMs < 1 ||
    timeoutMs > 30000
  )
    throw new Error('INVALID_TIMEOUT');
  return { deadline: performance.now() + ms, signal: limits.signal, timeoutMs };
}
export function stopped(b: Budget) {
  return b.signal?.aborted
    ? 'cancelled'
    : performance.now() + 1 >= b.deadline
      ? 'budget'
      : undefined;
}
export function trusted(path: string, pin: string) {
  const bytes = regular(realpathSync.native('.'), path);
  if (digest(bytes) !== pin) throw new Error('UNTRUSTED_BYTES');
  return bytes;
}
function load(root: string, name: string) {
  if (!existsSync(join(root, name))) throw new Error('MISSING_REPORT');
  return regular(root, name).toString('utf8');
}
function json(root: string, name: string): unknown {
  return JSON.parse(load(root, name));
}
function failure(error: unknown, b: Budget): Failure {
  if (error instanceof SyntaxError || error instanceof z.ZodError)
    return 'invalid report';
  if (error instanceof Error) {
    switch (error.message) {
      case 'MISSING_REPORT':
        return 'missing report';
      case 'TIMEOUT':
        return stopped(b) ?? 'timeout';
      case 'CANCELLED':
        return 'cancelled';
      case 'RUNNER_START_FAILED':
      case 'RUNNER_CRASH':
        return 'runner failure';
      case 'BAD_OBSERVATION':
        return 'inconsistent observation';
      case 'MUTATION_INVENTORY':
      case 'MUTATION_CODE':
        return 'engine unavailable';
    }
  }
  throw error;
}
async function isolated<T>(
  files: Files,
  b: Budget,
  mode: 'instrument' | 'mutation',
  read: (root: string, exit: number) => T,
): Promise<T | Failure> {
  const stop = stopped(b);
  if (stop) return stop;
  const a = allocate('mutations');
  try {
    for (const [path, bytes] of Object.entries(files)) {
      const file = join(a.root, path);
      mkdirSync(dirname(file), { recursive: true });
      writeFileSync(file, bytes, { flag: 'wx' });
    }
    verifyFiles(a.root, files);
    const timeoutMs = Math.min(
      b.timeoutMs,
      Math.floor(b.deadline - performance.now()),
    );
    if (timeoutMs < 1) return 'budget';
    let exit: number;
    try {
      exit = await execute(
        a.root,
        { timeoutMs, ...(b.signal ? { signal: b.signal } : {}) },
        mode,
      );
    } catch (error) {
      return failure(error, b);
    }
    a.verify();
    verifyFiles(a.root, files);
    if (exit !== 0 && (mode === 'instrument' || exit !== 1))
      return 'runner failure';
    const late = stopped(b);
    if (late) return late;
    try {
      return read(a.root, exit);
    } catch (error) {
      return failure(error, b);
    }
  } finally {
    a.cleanup();
  }
}
const dir = 'fixtures/mini-cpq/scenarios/s2/';
function verifyHead(head: Files) {
  const expected: Files = inputs('boundary', true).head;
  if (
    Object.keys(head).length !== Object.keys(expected).length ||
    Object.entries(expected).some(
      ([key, bytes]) => !Object.hasOwn(head, key) || !head[key]?.equals(bytes),
    )
  )
    throw new Error('MUTATION_SOURCE');
}
export function instrument(head: Files, ranges: unknown, b: Budget) {
  verifyHead(head);
  if (!same(ranges, approvedRanges())) throw new Error('MUTATION_SCOPE');
  const engine = 'node_modules/@stryker-mutator/instrumenter/';
  trusted(
    engine + 'package.json',
    '283cd990088a4f8a4c1870a89f464bfd415b501abed36c44c59321f75c0d466e',
  );
  trusted(
    engine + 'dist/src/instrumenter.js',
    'dd43e00c0e5e81b2fcb5e5023b22f0e400ae5bfd4325378c3b714563dece4e14',
  );
  return isolated(
    {
      ...head,
      'instrument.mjs': trusted(dir + 'instrument.mjs', generator),
      'ranges.json': Buffer.from(JSON.stringify(approvedRanges())),
    },
    b,
    'instrument',
    (root) => verifyEngine(json(root, 'inventory.json')),
  );
}
const status = z.enum(['passed', 'failed']);
const Report = z.strictObject({
  version: z.literal(1),
  reason: status,
  modules: z.literal(1),
  errors: z.literal(0),
  results: z.tuple([
    z.strictObject({
      path: z.string(),
      title: z.string(),
      status,
      duration: z.number().min(0).max(30000),
      errors: z
        .array(
          z.strictObject({
            name: z.literal('AssertionError'),
            actual: z.string(),
            expected: z.string(),
          }),
        )
        .max(1),
    }),
  ]),
});
export function observation(
  root: string,
  group: Group,
  run: Run,
  attempt: number,
  exit: number,
): Trial {
  const {
    reason,
    results: [row],
  } = Report.parse(json(root, 'report.json'));
  const manifest = groups[group];
  if (
    row.path !== manifest.path ||
    row.title !== manifest.title ||
    row.status !== reason
  )
    throw new Error('BAD_OBSERVATION');
  const calls = [Call.parse(json(root, 'quantityTotal.json'))];
  if (existsSync(join(root, 'freight.json')))
    calls.push(Call.parse(json(root, 'freight.json')));
  const loaded = [load(root, 'loaded-0.txt'), load(root, 'loaded-1.txt')];
  if (existsSync(join(root, 'loaded-2.txt')))
    loaded.push(load(root, 'loaded-2.txt'));
  const t = Trial.parse({
    group,
    run: runId(run),
    attempt,
    status: reason,
    exit,
    loaded,
    calls,
    assertion: row.errors[0] ?? null,
  });
  if (!consistent(t, group, run, attempt)) throw new Error('BAD_OBSERVATION');
  return t;
}
export async function trial(
  head: Files,
  code: Files,
  group: Group,
  run: Run,
  attempt: number,
  b: Budget,
): Promise<Trial> {
  verifyHead(head);
  if (
    Object.keys(code).length !== 2 ||
    ([pricing, freight] as const).some(
      (p) =>
        !Object.hasOwn(code, p) ||
        digest(code[p] ?? Buffer.alloc(0)) !== switched[p],
    ) ||
    (typeof run !== 'string' && !inventory.some((m) => same(m, run)))
  )
    throw new Error('MUTATION_CODE');
  const active = typeof run === 'string' ? null : run.nativeId;
  const test = groups[group].path;
  const files: Files = {
    ...head,
    ...(run === 'original' ? {} : code),
    'mutate.mjs': trusted(dir + 'mutate.mjs', config),
    'plan.json': Buffer.from(JSON.stringify({ test, active })),
  };
  if (group === 'wholesale') {
    Reflect.deleteProperty(files, groups.selected.path);
    files[test] = trusted(
      'fixtures/mini-cpq/scenarios/s1/suite.txt',
      groups.wholesale.test,
    );
  }
  const result = await isolated(files, b, 'mutation', (root, exit) =>
    observation(root, group, run, attempt, exit),
  );
  return typeof result === 'string'
    ? { group, run: runId(run), attempt, failure: result }
    : result;
}
