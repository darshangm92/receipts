import { z } from 'zod';
import {
  Observation,
  Scenario,
  selected,
  target,
  type Claim,
} from '../contracts/records.ts';
import { regular } from '../git/files.ts';
import { execute, type Limits } from './process.ts';

const Call = z.strictObject({
  version: z.literal(1),
  input: z.int().positive(),
  expected: z.int().nonnegative(),
  actual: z.int().nonnegative(),
});
const failure = z.strictObject({
  name: z.literal('AssertionError'),
  expected: z.string().max(16),
  actual: z.string().max(16),
});
const Report = z.strictObject({
  version: z.literal(1),
  reason: z.enum(['passed', 'failed']),
  modules: z.literal(1),
  errors: z.literal(0),
  results: z.tuple([
    z.strictObject({
      title: Scenario,
      path: z.literal(selected),
      status: z.enum(['passed', 'failed']),
      duration: z.number().min(0).max(30000),
      errors: z.array(failure).max(1),
    }),
  ]),
});

export function classify(
  claim: Claim,
  exit: number,
  raw: unknown,
  trace: unknown,
) {
  const report = Report.parse(raw);
  const [row] = report.results;
  const call = Call.parse(trace);
  const passed = call.expected === call.actual;
  const [error] = row.errors;
  if (
    row.title !== claim.title ||
    call.input !== claim.input ||
    call.expected !== claim.expected ||
    report.reason !== row.status ||
    row.status !== (passed ? 'passed' : 'failed') ||
    exit !== (passed ? 0 : 1) ||
    (passed
      ? !!error
      : !error ||
        error.expected !== String(call.expected) ||
        error.actual !== String(call.actual))
  )
    throw new Error('INCOMPARABLE_REPORT');
  return {
    ...call,
    durationMs: row.duration,
    outcome: passed ? 'pass' : 'mismatch',
    failure: passed ? 'none' : 'assertion',
  };
}

export function collector(claim: Claim, limits: Limits) {
  return async (
    cwd: string,
    revision: 'base' | 'head',
    commit: string,
    attempt: 1 | 2,
  ): Promise<Observation> => {
    const exit = await execute(cwd, limits);
    function load(path: string): unknown {
      return JSON.parse(regular(cwd, path).toString('utf8'));
    }
    try {
      const result = classify(
        claim,
        exit,
        load('report.json'),
        load('call.json'),
      );
      return Observation.parse({
        ...result,
        id: revision + '-' + attempt,
        kind: 'direct-assertion',
        revision,
        commit,
        caseId: claim.caseId,
        attempt,
        target,
        location: selected + ':5',
        artifact: 'receipt.json',
      });
    } catch {
      throw new Error('INVALID_RUNNER_EVIDENCE');
    }
  };
}
