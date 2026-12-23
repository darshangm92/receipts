import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, resolve } from 'node:path';
import { expect, it } from 'vitest';
import { buildScenario } from '../scripts/scenario-builder.ts';

for (const scenario of ['boundary', 'already-green'] as const) {
  it(
    scenario + ' compares identical assertions on both snapshots',
    () => {
      const tests: string[] = [];
      for (const revision of ['base', 'head'] as const) {
        const { root, cleanup, git } = buildScenario(scenario, revision);
        function checkBytes() {
          const fixture = 'fixtures/mini-cpq/';
          const defective = readFileSync(fixture + 'scenarios/base/pricing.ts');
          const corrected = readFileSync(fixture + 'src/pricing.ts');
          const selected = readFileSync(
            fixture + 'scenarios/' + scenario + '.ts',
          );
          const hash = (data: Buffer) =>
            createHash('sha256').update(data).digest('hex');
          expect(hash(defective)).toBe(
            '94de3493a3e99058d8ecccc38fa12dfb7e317839541d266701cd7c0fe02638ae',
          );
          expect(hash(selected)).toBe(
            scenario === 'boundary'
              ? '018ac182b2fb6c16eb95e6a218dec0cd6a15a3252dc911cd03b85491523400c7'
              : '63603d61efd73b7eed750aa67c528a3ae1d36113c8a46577d5548ea012af39ce',
          );
          expect(corrected.toString()).toBe(
            defective.toString().replace('quantity > 10', 'quantity >= 10'),
          );
          const config = Buffer.from(
            "export default { test: { include: ['scenarios/selected.test.ts'] } };\n",
          );
          expect(git(['show', ':src/pricing.ts'])).toEqual(defective);
          expect(git(['show', ':vitest.config.mjs'])).toEqual(config);
          expect(readFileSync(join(root, 'vitest.config.mjs'))).toEqual(config);
          expect(readFileSync(join(root, 'src/pricing.ts'))).toEqual(
            revision === 'base' ? defective : corrected,
          );
          expect(
            readFileSync(join(root, 'scenarios/selected.test.ts')),
          ).toEqual(selected);
        }
        try {
          checkBytes();
          tests.push(
            readFileSync(join(root, 'scenarios/selected.test.ts'), 'utf8'),
          );
          const result = spawnSync(
            process.execPath,
            [
              resolve('node_modules/vitest/vitest.mjs'),
              'run',
              '--config',
              'vitest.config.mjs',
              '--reporter=json',
              '--outputFile=result.json',
            ],
            { cwd: root, encoding: 'utf8', timeout: 20000 },
          );
          expect(result.error).toBeUndefined();
          checkBytes();
          const detects = scenario === 'boundary' && revision === 'base';
          expect(result.status, result.stderr).toBe(detects ? 1 : 0);
          const report: unknown = JSON.parse(
            readFileSync(join(root, 'result.json'), 'utf8'),
          );
          expect(report).toMatchObject({
            numTotalTests: 1,
            numPassedTests: detects ? 0 : 1,
            numFailedTests: detects ? 1 : 0,
            testResults: [
              {
                assertionResults: [
                  {
                    title: scenario,
                    status: detects ? 'failed' : 'passed',
                    failureMessages: detects
                      ? [expect.stringContaining('expected 100000 to be 90000')]
                      : [],
                  },
                ],
              },
            ],
          });
        } finally {
          cleanup();
          expect(existsSync(root)).toBe(false);
        }
      }
      expect(tests[0]).toBe(tests[1]);
    },
    50000,
  );
}
