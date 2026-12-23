import { spawnSync } from 'node:child_process';
import { it, expect } from 'vitest';

it('rejects extra arguments in the compiled CLI before running the fixture', () => {
  const child = spawnSync(
    process.execPath,
    ['dist/packages/cli/src/main.js', 'boundary', 'extra'],
    { encoding: 'utf8', timeout: 5000 },
  );
  expect(child.status).toBe(1);
  expect(child.stdout).toBe('');
  expect(child.stderr.trim()).toBe(
    'Receipt unavailable (INVALID_INPUT_OR_EXECUTION).',
  );
});
