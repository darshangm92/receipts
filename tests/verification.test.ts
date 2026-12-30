import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { allocate } from '../scripts/scratch.ts';

it.each([
  ['hosted.ts', 'json', 'INVALID_RESPONSE'],
  ['hosted.ts', 'cli', 'API_UNAVAILABLE'],
  ['hosted.ts', 'schema', 'INVALID_RESPONSE'],
  ['hosted.ts', 'log', 'API_UNAVAILABLE'],
  ['release.mjs', 'missing-pages', 'VERIFICATION_FAILED'],
  ['release.mjs', 'json', 'INVALID_RESPONSE'],
  ['release.mjs', 'cli', 'API_UNAVAILABLE'],
  ['release.mjs', 'child', 'RELEASE_CHILD_FAILED'],
])('bounds %s diagnostics for %s failures', (entry, mode, expected) => {
  const scratch = allocate('probes');
  try {
    const proof = join(scratch.root, 'reached');
    const result = spawnSync(
      process.execPath,
      ['--import', './tests/verification-preload.mjs', 'scripts/' + entry],
      {
        encoding: 'utf8',
        windowsHide: true,
        timeout: 8000,
        env: {
          ...process.env,
          RECEIPTS_TEST_PROOF: proof,
          RECEIPTS_TEST_FAILURE: mode,
          RECEIPTS_APPROVED_REPOSITORY: 'darshangm92/receipts',
          npm_config_user_agent: 'npm/11.12.1',
        },
      },
    );
    expect(result.status).toBe(1);
    expect(readFileSync(proof, 'utf8')).toBe(mode);
    expect((result.stdout + result.stderr).includes('SYNTHETIC_CANARY')).toBe(
      false,
    );
    expect(result.stdout.length).toBeLessThan(512);
    expect(result.stderr.trim()).toBe(expected);
  } finally {
    scratch.cleanup();
  }
});
