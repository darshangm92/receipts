import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { childEnv } from '../git/repository.ts';

export type Limits = { signal?: AbortSignal; timeoutMs?: number };

export function execute(
  cwd: string,
  { signal, timeoutMs = 30000 }: Limits,
  mode: 'regression' | 'coverage' | 'instrument' | 'mutation' = 'regression',
): Promise<number> {
  if (!Number.isInteger(timeoutMs) || timeoutMs < 1 || timeoutMs > 30000)
    throw new Error('INVALID_TIMEOUT');
  if (signal?.aborted) throw new Error('CANCELLED');
  // Keep Vite's temporary config under the worktree. The pinned harness uses
  // worker threads only. Deny child_process rather than managing grandchildren.
  mkdirSync(resolve(cwd, 'node_modules'));
  return new Promise((accept, reject) => {
    const child = spawn(
      process.execPath,
      [
        '--permission',
        '--allow-fs-read=*',
        '--allow-fs-write=' + cwd,
        ...(mode === 'instrument'
          ? ['instrument.mjs']
          : [
              '--allow-worker',
              '--allow-addons',
              resolve('node_modules/vitest/vitest.mjs'),
              'run',
              '--config',
              mode === 'mutation'
                ? 'mutate.mjs'
                : mode === 'coverage'
                  ? 'measure.mjs'
                  : 'vitest.config.mjs',
            ]),
      ],
      {
        cwd,
        env: { ...childEnv(), CI: '1' },
        stdio: 'ignore',
        windowsHide: true,
      },
    );
    let problem: string | undefined;
    function stop(code: string) {
      if (problem || !child.pid || child.exitCode !== null) return;
      problem = code;
      if (!child.kill('SIGKILL')) problem = 'STOP_FAILED';
    }
    const cancel = () => stop('CANCELLED');
    const timer = setTimeout(() => stop('TIMEOUT'), timeoutMs);
    signal?.addEventListener('abort', cancel, { once: true });
    child.once('error', () => {
      problem = 'RUNNER_START_FAILED';
    });
    child.once('close', (code) => {
      clearTimeout(timer);
      signal?.removeEventListener('abort', cancel);
      if (problem || code === null)
        reject(new Error(problem ?? 'RUNNER_CRASH'));
      else accept(code);
    });
  });
}
