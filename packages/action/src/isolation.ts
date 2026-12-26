import { spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { resolve } from 'node:path';
import { z } from 'zod';
import { hash } from '../../core/src/contracts/records.ts';
import { Failure, type Event } from '../../core/src/runners/attempts.ts';
import { Example } from '../../core/src/claims/explicit.ts';
import { requireCheck } from './archive.ts';
import type { Snapshot } from './snapshot.ts';

export const Observation = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('error'), failure: Failure }),
  z.strictObject({
    kind: z.literal('assertion'),
    call: Example,
    expected: z.int().nonnegative(),
    actual: z.int().nonnegative(),
    outcome: z.enum(['pass', 'mismatch']),
  }),
]);
export type Attempt = (
  s: Snapshot,
  t: Snapshot['tests'][number],
  side: 'base' | 'head',
) => Event;
export function requireIsolation(info: unknown) {
  const caps = z
    .object({
      OSType: z.literal('linux'),
      MemoryLimit: z.literal(true),
      SwapLimit: z.literal(true),
      PidsLimit: z.literal(true),
      CpuCfsQuota: z.literal(true),
      SecurityOptions: z.array(z.string()),
    })
    .safeParse(info);
  requireCheck(
    caps.success &&
      caps.data.SecurityOptions.some((option) =>
        option.startsWith('name=seccomp'),
      ),
    'ISOLATION_UNAVAILABLE',
  );
}
export function containerArgs(name: string, image: string, root: string) {
  requireCheck(/^[\w/.-]+$/.test(root) && root.startsWith('/'), 'MOUNT_PATH');
  return [
    'run',
    '--rm',
    '--name',
    name,
    '--pull=never',
    '--network=none',
    '--read-only',
    '--cap-drop=ALL',
    '--security-opt=no-new-privileges',
    '--pids-limit=128',
    '--memory=2g',
    '--memory-swap=2g',
    '--cpus=1',
    '--user=65534:65534',
    '--ipc=private',
    '--log-driver=none',
    '--tmpfs=/tmp:rw,nosuid,nodev,size=64m',
    '--tmpfs=/work:rw,nosuid,nodev,size=128m,mode=1777',
    '--workdir=/work',
    '--mount',
    'type=bind,src=' + root + '/node_modules,dst=/opt/node_modules,readonly',
    '--mount',
    'type=bind,src=' +
      root +
      '/packages/action/harness.mjs,dst=/opt/harness.mjs,readonly',
    '--entrypoint=/usr/local/bin/node',
    '-i',
    'node@sha256:' + hash.parse(image),
    '/opt/harness.mjs',
  ];
}
export function isolated(image: string): Attempt {
  requireCheck(process.platform === 'linux', 'ISOLATION_UNAVAILABLE');
  const docker = (args: string[], timeout: number, input?: string) =>
    spawnSync('/usr/bin/docker', args, {
      env: {
        PATH: '/usr/bin:/bin',
        HOME: '/nonexistent',
        DOCKER_HOST: 'unix:///var/run/docker.sock',
      },
      timeout,
      killSignal: 'SIGKILL',
      maxBuffer: 32768,
      encoding: 'utf8',
      input,
      windowsHide: true,
    });
  const info = docker(['info', '--format', '{{json .}}'], 5000);
  requireCheck(info.status === 0, 'ISOLATION_UNAVAILABLE');
  requireIsolation(JSON.parse(info.stdout));
  const started = Date.now();
  return (s, t, side) => {
    requireCheck(Date.now() - started < 570000, 'EVALUATION_TIMEOUT');
    const name = 'receipts-' + randomUUID();
    const args = containerArgs(name, image, resolve('.'));
    try {
      const run = docker(
        args,
        30000,
        JSON.stringify({
          files: s.files[side],
          test: t.after,
          title: t.title,
          example: t.example,
        }),
      );
      if (run.error && 'code' in run.error && run.error.code === 'ETIMEDOUT')
        return { kind: 'error', failure: 'timeout' };
      requireCheck(
        !run.error &&
          run.status !== 125 &&
          run.status !== 126 &&
          run.status !== 127,
        'ISOLATION_UNAVAILABLE',
      );
      if (run.status !== 0) return { kind: 'error', failure: 'crash' };
      return Observation.parse(JSON.parse(run.stdout));
    } finally {
      const cleanup = docker(['rm', '--force', name], 5000);
      requireCheck(
        cleanup.status === 0 ||
          (cleanup.status === 1 &&
            cleanup.stderr.trim() ===
              'Error response from daemon: No such container: ' + name),
        'ISOLATION_CLEANUP',
      );
    }
  };
}
