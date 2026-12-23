import { spawnSync } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  renameSync,
  symlinkSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { expect, it } from 'vitest';
import { allocate } from '../scripts/scratch.ts';
import { buildScenario } from '../scripts/scenario-builder.ts';

const moduleUrl = pathToFileURL(resolve('scripts/scenario-builder.ts')).href;
for (const [scenario, revision, code] of [
  ['bogus', 'base', 'UNKNOWN_SCENARIO'],
  ['boundary', 'invalid', 'UNKNOWN_REVISION'],
  ['boundary', 'head', 'ENOENT'],
  ['parent', 'head', 'UNSAFE_DIRECTORY'],
  ['child', 'head', 'UNSAFE_DIRECTORY'],
] as const) {
  it('isolates setup ' + scenario + ' ' + code, () => {
    const probe = allocate('probes');
    try {
      const cwd = join(probe.root, 'project');
      const sibling = join(probe.root, 'other');
      mkdirSync(cwd);
      mkdirSync(sibling);
      writeFileSync(join(sibling, 'keep'), 'keep');
      const parent = join(cwd, '.receipts');
      const child = join(parent, 'scenarios');
      if (scenario === 'parent') symlinkSync(sibling, parent, 'junction');
      if (scenario === 'child') {
        mkdirSync(parent);
        symlinkSync(sibling, child, 'junction');
      }
      const input = scenario === 'bogus' ? scenario : 'boundary';
      const script =
        'import {buildScenario} from ' +
        JSON.stringify(moduleUrl) +
        ';try {buildScenario(...process.argv.slice(1))}catch(e){console.error(e.code??e.message);process.exitCode=1}';
      const result = spawnSync(
        process.execPath,
        ['--input-type=module', '-e', script, input, revision],
        { cwd, encoding: 'utf8', timeout: 8000 },
      );
      expect(result.stderr.trim()).toBe(code);
      expect(result.status).toBe(1);
      if (code.startsWith('UNKNOWN')) expect(existsSync(parent)).toBe(false);
      if (code === 'ENOENT') expect(readdirSync(child)).toEqual([]);
      expect(readdirSync(sibling)).toEqual(['keep']);
      expect(readFileSync(join(sibling, 'keep'), 'utf8')).toBe('keep');
    } finally {
      probe.cleanup();
    }
  });
}
it('refuses to delete a replacement or a sibling after runner failure', () => {
  const run = buildScenario('boundary', 'base');
  const sibling = allocate('scenarios');
  const moved = join(sibling.root, 'original');
  try {
    const result = spawnSync(join(run.root, 'missing-runner'), [], {
      cwd: run.root,
      timeout: 1000,
    });
    expect(result.error).toMatchObject({ code: 'ENOENT' });
    renameSync(run.root, moved);
    symlinkSync(sibling.root, run.root, 'junction');
    try {
      expect(run.cleanup).toThrow('DIRECTORY_REPLACED');
      expect(existsSync(moved)).toBe(true);
    } finally {
      unlinkSync(run.root);
      renameSync(moved, run.root);
    }
  } finally {
    run.cleanup();
    sibling.cleanup();
  }
  expect(existsSync(run.root)).toBe(false);
});
