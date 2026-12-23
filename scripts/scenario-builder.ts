import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { allocate } from './scratch.ts';

export type Scenario = 'boundary' | 'already-green';
export type Revision = 'base' | 'head';

// Build only repository-owned fixtures. The index holds the common defective
// snapshot so git diff in a corrected workspace shows the production fix.
export function buildScenario(scenario: unknown, revision: unknown) {
  if (scenario !== 'boundary' && scenario !== 'already-green')
    throw new Error('UNKNOWN_SCENARIO');
  if (revision !== 'base' && revision !== 'head')
    throw new Error('UNKNOWN_REVISION');
  const fixture = resolve('fixtures/mini-cpq');
  const allocation = allocate('scenarios');
  const { root } = allocation;
  try {
    // A parent Git command may export its index or worktree. Keep writes local.
    const env = Object.fromEntries(
      Object.entries(process.env).filter(
        ([key]) => !key.toUpperCase().startsWith('GIT_'),
      ),
    );
    env.GIT_CONFIG_GLOBAL = join(root, 'empty.gitconfig');
    env.GIT_CONFIG_NOSYSTEM = '1';
    writeFileSync(env.GIT_CONFIG_GLOBAL, '');
    const git = (args: string[]) =>
      execFileSync(
        'git',
        [
          '-c',
          'core.hooksPath=' + join(root, '.git', 'disabled-hooks'),
          ...args,
        ],
        { cwd: root, env, timeout: 5000 },
      );
    git(['init', '--quiet', '--template=']);
    mkdirSync(join(root, 'src'));
    mkdirSync(join(root, 'scenarios'));
    const production = join(root, 'src/pricing.ts');
    copyFileSync(join(fixture, 'scenarios/base/pricing.ts'), production);
    writeFileSync(
      join(root, 'vitest.config.mjs'),
      "export default { test: { include: ['scenarios/selected.test.ts'] } };\n",
    );
    git([
      '-c',
      'core.autocrlf=false',
      'add',
      '--',
      'src/pricing.ts',
      'vitest.config.mjs',
    ]);
    if (revision === 'head')
      copyFileSync(join(fixture, 'src/pricing.ts'), production);
    const selected =
      scenario === 'boundary' ? 'boundary.ts' : 'already-green.ts';
    copyFileSync(
      join(fixture, 'scenarios', selected),
      join(root, 'scenarios/selected.test.ts'),
    );
    allocation.verify();
    return { ...allocation, git };
  } catch (error) {
    allocation.cleanup();
    throw error;
  }
}
