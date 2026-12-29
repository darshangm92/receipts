import { invocations } from './profile.ts';
import { coveragePins } from './pins.ts';
import { existsSync, mkdirSync, realpathSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { z } from 'zod';
import { allocate } from '../../../../../scripts/scratch.ts';
import { selected, type Revisions } from '../../contracts/records.ts';
import { digest, inputs, regular, verifyFiles } from '../../git/files.ts';
import { git } from '../../git/repository.ts';
import { execute, type Limits } from '../../runners/process.ts';
import { classify } from '../../runners/vitest.ts';
import { declaration, pins } from '../profile.ts';
import { Coverage } from './contract.ts';
import { changes, type Change } from './diff.ts';
import { measure } from './map.ts';

const extra = 'scenarios/wholesale.test.ts';
const pass = z.strictObject({
  path: z.string(),
  title: z.string(),
  status: z.literal('passed'),
  errors: z.tuple([]),
  duration: z.number().min(0).max(30000),
});
const result = z.strictObject({
  version: z.literal(1),
  reason: z.literal('passed'),
  modules: z.int(),
  errors: z.literal(0),
  results: z.array(pass).min(1).max(2),
});
export function checkGroup(raw: unknown, call: unknown, broad: boolean) {
  const report = result.parse(raw);
  const tests = report.results;
  if (
    report.modules !== tests.length ||
    tests.length !== (broad ? 2 : 1) ||
    (broad &&
      !tests.some((t) => t.path === extra && t.title === 'wholesale shipping'))
  )
    throw new Error('WRONG_GROUP');
  const observed = classify(
    declaration('boundary'),
    0,
    {
      ...report,
      modules: 1,
      results: tests.filter((t) => t.path === selected),
    },
    call,
  );
  return invocations(broad, observed.input);
}
function trusted(path: string, pin: string) {
  const bytes = regular(realpathSync.native('.'), path);
  if (digest(bytes) !== pin) throw new Error('UNTRUSTED_BYTES');
  return bytes;
}

// Fresh snapshots of reviewed bytes only. No paths, configuration, commands
// or test code from an external repository enter this execution boundary.
export async function runGroup(diff: Change[], broad: boolean, limits: Limits) {
  const measurement = await executeGroup(diff, broad, limits);
  return broad
    ? {
        ...measurement,
        group: 'broader',
        tests: [pins.boundary, coveragePins.suite],
      }
    : { ...measurement, group: 'selected', tests: [pins.boundary] };
}
async function executeGroup(diff: Change[], broad: boolean, limits: Limits) {
  const dir = 'fixtures/mini-cpq/scenarios/s1/';
  trusted(
    'node_modules/@vitest/coverage-v8/dist/provider.js',
    '9f7848b27aabc311e867d9a034b4f569892e68533b837116ab932e05fa20558f',
  );
  const files: Record<string, Buffer> = {
    ...inputs('boundary', true).head,
    'measure.mjs': trusted(dir + 'measure.mjs', coveragePins.measure),
    'provider.mjs': trusted(dir + 'provider.mjs', coveragePins.provider),
    ...(broad
      ? { [extra]: trusted(dir + 'suite.txt', coveragePins.suite) }
      : {}),
  };
  for (const change of diff)
    if (!files[change.path]?.equals(Buffer.from(change.source)))
      throw new Error('SOURCE_DRIFT');
  const allocation = allocate('measurements');
  const { root } = allocation;
  try {
    for (const [path, bytes] of Object.entries(files)) {
      mkdirSync(dirname(join(root, path)), { recursive: true });
      writeFileSync(join(root, path), bytes, { flag: 'wx' });
    }
    verifyFiles(root, files);
    let exit;
    let timeout = false;
    try {
      exit = await execute(root, limits, 'coverage');
    } catch (error) {
      if (
        !(error instanceof Error) ||
        !['TIMEOUT', 'RUNNER_CRASH', 'RUNNER_START_FAILED'].includes(
          error.message,
        )
      )
        throw error;
      timeout = error.message === 'TIMEOUT';
      exit = -1;
    }
    allocation.verify();
    verifyFiles(root, files);
    const read = (p: string): unknown =>
      JSON.parse(regular(root, p).toString('utf8'));
    if (
      exit !== 0 ||
      !existsSync(join(root, 'report.json')) ||
      !existsSync(join(root, 'call.json'))
    )
      return measure(root, diff, {}, [], timeout ? 'timeout' : 'runner failed');
    try {
      const calls = checkGroup(read('report.json'), read('call.json'), broad);
      const maps = existsSync(join(root, 'maps.jsonl'))
        ? regular(root, 'maps.jsonl')
            .toString('utf8')
            .trim()
            .split('\n')
            .filter(Boolean)
            .map((line): unknown => JSON.parse(line))
        : [];
      const report = 'metrics/coverage-final.json';
      return measure(
        root,
        diff,
        existsSync(join(root, report)) ? read(report) : {},
        maps,
        undefined,
        calls,
      );
    } catch (error) {
      // Discard the whole group on an invalid report. Never mask file,
      // cancellation or cleanup failures.
      if (
        error instanceof z.ZodError ||
        error instanceof SyntaxError ||
        (error instanceof Error &&
          /^(WRONG_GROUP|INCOMPARABLE_REPORT|INVALID_(COUNTERS|LOCATION|BRANCH|COVERAGE_PATH|MAP_PATH))$/.test(
            error.message,
          ))
      ) {
        return measure(root, diff, {}, [], 'invalid report');
      }
      throw error;
    }
  } finally {
    allocation.cleanup();
  }
}
export async function collectCoverage(
  repo: string,
  refs: Revisions,
  limits: Limits,
): Promise<Coverage> {
  const diff = changes(repo, refs);
  const blob = git(repo, 'rev-parse', refs.head + ':' + selected)
    .toString()
    .trim();
  const measurement = await runGroup(diff, false, limits);
  const control = await runGroup(diff, true, limits);
  return Coverage.parse({
    version: 1,
    collector: 'vitest-v8@4.1.12',
    mapVersion: 3,
    config: coveragePins.measure,
    adapter: coveragePins.provider,
    installation: coveragePins.install,
    head: refs.head,
    mergeBase: refs.mergeBase,
    claimId: 'boundary-1',
    selected: [
      {
        caseId: 'boundary/ten',
        path: selected,
        blob,
        testSha256: pins.boundary,
      },
    ],
    measurement,
    comparison: {
      additionalTest: 'wholesale shipping',
      testSha256: coveragePins.suite,
      measurement: control,
    },
  });
}
