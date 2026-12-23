import { spawnSync } from 'node:child_process';
import { readFileSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { expect, it } from 'vitest';
import { buildScenario } from '../scripts/scenario-builder.ts';

for (const scenario of ['boundary', 'already-green'] as const) {
  it(
    scenario + ' compares identical assertions on both snapshots',
    () => {
      const tests: string[] = [];
      for (const revision of ['base', 'head'] as const) {
        const root = buildScenario(scenario, revision);
        try {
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
          rmSync(root, { recursive: true, force: true });
        }
      }
      expect(tests[0]).toBe(tests[1]);
    },
    50000,
  );
}
