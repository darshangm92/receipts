import { coveragePins } from '../evidence/coverage/pins.ts';
import { createHash } from 'node:crypto';
import { lstatSync, readFileSync, realpathSync } from 'node:fs';
import { join } from 'node:path';
import { selected, type Scenario } from '../contracts/records.ts';
import { pins } from '../evidence/profile.ts';

export const digest = (data: Buffer) =>
  createHash('sha256').update(data).digest('hex');
export function regular(root: string, path: string) {
  if (
    path !== 'node_modules/@vitest/coverage-v8/dist/provider.js' &&
    path !== 'node_modules/@stryker-mutator/instrumenter/package.json' &&
    path !==
      'node_modules/@stryker-mutator/instrumenter/dist/src/instrumenter.js' &&
    !/^(?:\.receipts\/reports\/)?[a-zA-Z0-9_-][a-zA-Z0-9_.-]*(\/[a-zA-Z0-9_-][a-zA-Z0-9_.-]*)*$/.test(
      path,
    )
  )
    throw new Error('UNSAFE_PATH');
  let file = root;
  for (const part of path.split('/')) {
    file = join(file, part);
    if (lstatSync(file).isSymbolicLink() || realpathSync.native(file) !== file)
      throw new Error('UNSAFE_LINK');
  }
  const stat = lstatSync(file);
  if (!stat.isFile() || stat.nlink !== 1 || stat.size > 1024 * 1024)
    throw new Error('INVALID_FILE');
  return readFileSync(file);
}

export function inputs(title: Scenario, gap = false) {
  if (gap && title !== 'boundary') throw new Error('INVALID_SELECTION');
  const root = realpathSync.native('.');
  const read = (path: string, pin: string) => {
    const data = regular(root, path);
    if (digest(data) !== pin) throw new Error('UNTRUSTED_BYTES');
    return data;
  };
  const cpq = 'fixtures/mini-cpq/';
  // The P3 comparison uses the original pinned lock bytes on both sides.
  // Separately fail closed on changes to the actual installation manifest.
  read('package-lock.json', coveragePins.install);
  const shared = {
    'package.json': read(cpq + 'package.json', pins.manifest),
    'package-lock.json': read(
      'evidence/p3/fixture-lock.json.txt',
      pins.lockfile,
    ),
    'vitest.config.mjs': read(cpq + 'scenarios/harness.mjs', pins.config),
  };
  const base = read(cpq + 'scenarios/base/pricing.ts', pins.base);
  const head = gap
    ? read(cpq + 'scenarios/s1/pricing.ts', coveragePins.gap)
    : read(cpq + 'src/pricing.ts', pins.head);
  const test = read(cpq + 'scenarios/' + title + '.ts', pins[title]);
  read(
    'node_modules/vitest/package.json',
    'e5a6d55e103f04929442595df0f641f128b02fd706ff01474c094863b44511d0',
  );
  read(
    'node_modules/vitest/vitest.mjs',
    '39db22f579acf5639bbb17a261408debbde03f4692c0c439e77e7f13aeba74d6',
  );
  return {
    base: { ...shared, 'src/pricing.ts': base },
    head: {
      ...shared,
      'src/pricing.ts': head,
      [selected]: test,
      ...(gap
        ? {
            'src/freight.ts': read(
              cpq + 'scenarios/s1/freight.ts',
              coveragePins.freight,
            ),
          }
        : {}),
    },
  };
}
export function verifyFiles(root: string, files: Record<string, Buffer>) {
  for (const [path, bytes] of Object.entries(files))
    if (!regular(root, path).equals(bytes)) throw new Error('WORKTREE_DRIFT');
}
