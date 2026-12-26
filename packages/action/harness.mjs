import { mkdirSync, writeFileSync, readFileSync, symlinkSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import process from 'node:process';
import { startVitest } from 'vitest/node';

// The host supplies one closed-grammar case. All writes here are container tmpfs.
const packet = JSON.parse(readFileSync(0, 'utf8'));
mkdirSync('src');
mkdirSync('scenarios');
mkdirSync('node_modules');
symlinkSync(
  dirname(fileURLToPath(import.meta.resolve('vitest/package.json'))),
  'node_modules/vitest',
  'junction',
);
for (const file of ['src/pricing.ts', 'src/policies.ts']) {
  if (typeof packet.files[file] === 'string')
    writeFileSync(file, packet.files[file]);
}
const selected = 'scenarios/selected.test.ts';
writeFileSync(selected, packet.test);
const transform = {
  name: 'receipts-observe',
  enforce: 'pre',
  transform(code, id) {
    if (resolve(id) !== resolve(selected)) return;
    const pattern = /expect\(([A-Za-z]+\([0-9truefals, ]+\))\)\.toBe\(/g;
    if ([...code.matchAll(pattern)].length !== 1)
      throw new Error('UNSUPPORTED_CASE');
    return (
      code.replace(pattern, 'expect(recordObserved($1)).toBe(') +
      "\nimport {writeFileSync as saveObserved} from 'node:fs';\nfunction recordObserved(value){saveObserved('operand.json',JSON.stringify(value),{flag:'wx'});return value;}\n"
    );
  },
};
let result = { kind: 'error', failure: 'collection' };
const reporter = {
  onTestRunEnd(modules, errors, reason) {
    if (
      errors.length ||
      modules.length !== 1 ||
      modules[0].errors().length ||
      modules[0].relativeModuleId.replaceAll('\\', '/') !== selected
    )
      return;
    const cases = Array.from(modules[0].children.allTests());
    if (cases.length !== 1 || cases[0].fullName !== packet.title) {
      result.failure = 'unexpected-id';
      return;
    }
    const row = cases[0].result();
    if (row.state === 'skipped') {
      result.failure = 'skip';
      return;
    }
    let actual;
    try {
      actual = JSON.parse(readFileSync('operand.json', 'utf8'));
    } catch {
      result.failure = 'setup';
      return;
    }
    const expected = packet.example.expected;
    const pass = expected === actual;
    const errorsAtSite = row.errors ?? [];
    const first = errorsAtSite[0];
    if (
      !Number.isSafeInteger(actual) ||
      actual < 0 ||
      reason !== (pass ? 'passed' : 'failed') ||
      row.state !== reason ||
      (pass
        ? errorsAtSite.length !== 0
        : errorsAtSite.length !== 1 ||
          first?.name !== 'AssertionError' ||
          String(first.expected) !== String(expected) ||
          String(first.actual) !== String(actual))
    )
      return;
    result = {
      kind: 'assertion',
      call: packet.example,
      expected,
      actual,
      outcome: pass ? 'pass' : 'mismatch',
    };
  },
};
const ctx = await startVitest(
  'test',
  [selected],
  {
    root: process.cwd(),
    config: false,
    include: [selected],
    watch: false,
    run: true,
    passWithNoTests: false,
    cache: false,
    pool: 'threads',
    maxWorkers: 1,
    retry: 0,
    reporters: [reporter],
    silent: true,
  },
  { plugins: [transform], cacheDir: resolve('cache') },
);
await ctx.close();
process.stdout.write(JSON.stringify(result));
process.exitCode = 0;
