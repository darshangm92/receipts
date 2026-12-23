import { spawnSync } from 'node:child_process';
import { symlinkSync, unlinkSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { it, expect } from 'vitest';
import { allocate } from '../scripts/scratch.ts';

for (const [dir, extension] of [
  ['scripts', 'ts'],
  ['dist', 'js'],
] as const) {
  it(
    'executes ' +
      dir +
      ' checks through a directory alias and stays silent on import',
    () => {
      const probe = allocate('probes');
      const alias = join(probe.root, 'alias');
      try {
        symlinkSync(resolve(dir), alias, 'junction');
        const node = join(alias, 'check-node.' + extension);
        const labels = join(alias, 'check-labels.' + extension);
        function run(args: string[], cwd = process.cwd()) {
          const result = spawnSync(process.execPath, args, {
            cwd,
            encoding: 'utf8',
            timeout: 8000,
          });
          expect(result.error).toBeUndefined();
          return [result.status, result.stdout.trim(), result.stderr.trim()];
        }
        expect(run([node])).toEqual([
          0,
          'Node.js ' + process.versions.node + ' is supported.',
          '',
        ]);
        expect(
          run([
            '--import',
            "data:text/javascript,Object.defineProperty(process.versions,'node',{value:'25.0.0'})",
            node,
          ]),
        ).toEqual([1, '', 'Receipts requires Node.js 24.x (received 25.0.0).']);
        expect(run([labels])).toEqual([
          0,
          'Validated development: 18 scenarios, 19 expectations. Recorded: 6 reserved scenarios (hash only). P2 3fa7e55b5ac85d8a97cf985465f53cd7c699c5bc SHA-256 14a944fe26c23a68335635b1e77404291f8ad58711a19637f5269217db06b3a1',
          '',
        ]);
        expect(run([labels], probe.root)).toEqual([
          1,
          '',
          'FREEZE_VERIFICATION_FAILED: require approved P2 history, pin and files.',
        ]);
        for (const positional of [[], ['--', '--offline'], [node]])
          expect(
            run(
              [
                '--input-type=module',
                '-e',
                [node, labels]
                  .map((p) => 'import ' + JSON.stringify(pathToFileURL(p).href))
                  .join(';'),
                ...positional,
              ],
              probe.root,
            ),
          ).toEqual([0, '', '']);
        unlinkSync(alias);
      } finally {
        probe.cleanup();
      }
    },
    30000,
  );
}
