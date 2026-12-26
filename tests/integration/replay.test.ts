import { spawnSync } from 'node:child_process';
import { it, expect } from 'vitest';

function run(...args: string[]) {
  return spawnSync(process.execPath, ['packages/cli/src/replay.ts', ...args], {
    encoding: 'utf8',
    timeout: 8000,
  });
}
it.each([
  ['boundary', 'Proven'],
  ['already-green', 'Contradicted'],
])('replays %s without executing a new comparison', (name, verdict) => {
  const result = run('evidence/p3/' + name + '/receipt.json');
  expect(result.status).toBe(0);
  expect(result.stdout).toContain('replay of local-trusted-fixture');
  expect(result.stdout).toContain('priority ' + verdict);
});
it('assesses new declarations against measured data and keeps missing tests unproven', () => {
  const result = run(
    '--claims',
    'evidence/p3/boundary/receipt.json',
    'evidence/p4/claims.json',
  );
  expect(result.status).toBe(0);
  expect(result.stdout).toContain('| ten | Proven |');
  expect(result.stdout).toContain('| eleven | Unproven |');
  expect(result.stdout).toContain('partial');
});
it('replays a stipulated mixed report with attribution and priority', () => {
  const result = run('evidence/p4/mixed/receipt.json');
  expect(result.status).toBe(0);
  expect(result.stdout).toContain('replay of stipulated');
  expect(result.stdout).toContain('priority Contradicted');
  expect(result.stdout).toContain('| mixed-1 | Proven |');
  expect(result.stdout).toContain('| mixed-2 | Contradicted |');
});
it('rejects replay traversal without logging the path', () => {
  const result = run('evidence/../private/receipt.json');
  expect(result.status).toBe(1);
  expect(result.stderr).not.toContain('private');
  expect(result.stdout).toBe('');
});
