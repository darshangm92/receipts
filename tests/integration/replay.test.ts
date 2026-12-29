import { parseReceipt } from '../../packages/core/src/contracts/receipt.ts';
import { readFileSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { allocate } from '../../scripts/scratch.ts';
import { replay, stipulated } from '../../packages/core/src/evidence/replay.ts';
import { spawnSync } from 'node:child_process';
import { it, expect } from 'vitest';

function run(...args: string[]) {
  return spawnSync(process.execPath, ['packages/cli/src/replay.ts', ...args], {
    encoding: 'utf8',
    timeout: 8000,
  });
}
it('keeps a diagnostic case link on replay and drops claim-specific exclusions when reassessing a changed claim', () => {
  const dir = allocate('reports');
  try {
    const input = replay(
      readFileSync('evidence/p3/boundary/receipt.json', 'utf8'),
    ).input;
    const claim = input.declarations.claims[0];
    if (!claim) throw new Error('MISSING_FIXTURE');
    const receipt = stipulated({
      ...input,
      tests: [],
      exclusions: [{ kind: 'stale', claimId: claim.id, caseIds: claim.refs }],
    });
    const folder = relative('.', dir.root).split(sep).join('/');
    writeFileSync(join(dir.root, 'receipt.json'), JSON.stringify(receipt));
    const previous = run(folder + '/receipt.json');
    expect(previous.status).toBe(0);
    expect(previous.stdout).toContain('boundary/ten (stale evidence)');
    claim.refs = ['different/reference'];
    writeFileSync(
      join(dir.root, 'claims.json'),
      JSON.stringify(input.declarations),
    );
    const replacement = run(
      '--claims',
      folder + '/receipt.json',
      folder + '/claims.json',
    );
    expect(replacement.status).toBe(0);
    expect(replacement.stdout).toContain('no-eligible-case');
    expect(replacement.stdout).not.toContain('stale-evidence');
  } finally {
    dir.cleanup();
  }
});
it.each([
  ['boundary', 'Proven'],
  ['already-green', 'Contradicted'],
])('replays %s without executing a new comparison', (name, verdict) => {
  const result = run('evidence/p3/' + name + '/receipt.json');
  expect(result.status).toBe(0);
  expect(result.stdout).toContain('replay of local-trusted-fixture');
  expect(result.stdout).toContain('priority ' + verdict);
  expect(result.stdout).toContain(
    'revision IDs unauthenticated. No fresh execution.',
  );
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
it('reassesses the archived counterexample and replays a stipulated copy with its own origin', () => {
  const dir = allocate('reports');
  try {
    const receipt = 'evidence/p3/boundary/receipt.json';
    const input = replay(readFileSync(receipt, 'utf8')).input;
    const claim = input.declarations.claims[0];
    if (!claim?.examples[0]) throw new Error('MISSING_FIXTURE');
    claim.excerpt = input.declarations.title = 'Ten units cost 80000 paise.';
    claim.end = claim.excerpt.length;
    claim.examples[0].expected = 80000;
    const folder = relative('.', dir.root).split(sep).join('/');
    writeFileSync(
      join(dir.root, 'claims.json'),
      JSON.stringify(input.declarations),
    );
    writeFileSync(
      join(dir.root, 'receipt.json'),
      JSON.stringify(stipulated(input)),
    );
    const measured = run('--claims', receipt, folder + '/claims.json');
    const synthetic = run(folder + '/receipt.json');
    for (const r of [measured, synthetic]) {
      expect(r.status).toBe(0);
      expect(r.stdout).toContain('priority Contradicted');
      expect(r.stdout).toContain('head-mismatch');
    }
    expect(measured.stdout).toContain('replay of local-trusted-fixture');
    expect(synthetic.stdout).toContain('replay of stipulated');
  } finally {
    dir.cleanup();
  }
});
it('refuses coordinated impossible operands in CLI replay and reassessment', () => {
  const dir = allocate('reports');
  try {
    const r = parseReceipt(
      readFileSync('evidence/p3/boundary/receipt.json', 'utf8'),
    );
    for (const row of r.observations.slice(0, 2)) row.actual = 110000;
    const file = relative('.', join(dir.root, 'receipt.json'))
      .split(sep)
      .join('/');
    writeFileSync(file, JSON.stringify(r));
    for (const result of [
      run(file),
      run('--claims', file, 'evidence/p4/claims.json'),
    ]) {
      expect(result.status).toBe(1);
      expect(result.stdout).toBe('');
      expect(result.stderr).toContain('INVALID_RECEIPT');
    }
  } finally {
    dir.cleanup();
  }
});
