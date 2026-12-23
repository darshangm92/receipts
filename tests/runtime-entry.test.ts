import { spawnSync } from 'node:child_process';
import { expect, it } from 'vitest';

for (const entry of ['scripts/check-node.ts', 'dist/check-node.js']) {
  it.each([false, true])(entry + ' (simulate unsupported = %s)', (simulate) => {
    const preload =
      "data:text/javascript,Object.defineProperty(process.versions,'node',{value:'23.0.0'})";
    const args = simulate ? ['--import', preload, entry] : [entry];
    const run = spawnSync(process.execPath, args, {
      encoding: 'utf8',
      timeout: 5000,
    });
    expect(run.error).toBeUndefined();
    expect(run.status).toBe(simulate ? 1 : 0);
    expect(run.stdout.trim()).toBe(
      simulate ? '' : 'Node.js ' + process.versions.node + ' is supported.',
    );
    expect(run.stderr.trim()).toBe(
      simulate ? 'Receipts requires Node.js 24.x (received 23.0.0).' : '',
    );
  });
}
