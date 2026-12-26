import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
import { readFileSync } from 'node:fs';
import { it, expect } from 'vitest';
import { allocate } from '../../scripts/scratch.ts';
import { childEnv } from '../../packages/core/src/git/repository.ts';

it.each(['base', 'head'])(
  'measures the trusted %s fixture through the Action harness',
  (side) => {
    const work = allocate('probes');
    try {
      const file =
        side === 'base' ? 'scenarios/base/pricing.ts' : 'src/pricing.ts';
      const text = execFileSync(
        process.execPath,
        [resolve('packages/action/harness.mjs')],
        {
          cwd: work.root,
          timeout: 30000,
          env: { ...childEnv(), CI: '1' },
          encoding: 'utf8',
          input: JSON.stringify({
            files: {
              'src/pricing.ts': readFileSync(
                'fixtures/mini-cpq/' + file,
                'utf8',
              ),
            },
            title: 'boundary',
            test: readFileSync(
              'fixtures/mini-cpq/scenarios/boundary.ts',
              'utf8',
            ),
            example: {
              target: 'src/pricing.ts#quantityTotal',
              args: [10],
              expected: 90000,
            },
          }),
        },
      );
      expect(JSON.parse(text)).toMatchObject({
        kind: 'assertion',
        actual: side === 'base' ? 100000 : 90000,
        outcome: side === 'base' ? 'mismatch' : 'pass',
      });
    } finally {
      work.cleanup();
    }
  },
);
