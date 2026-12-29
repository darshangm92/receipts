import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { describe, it, expect } from 'vitest';
import { eligible } from '../../packages/action/src/main.ts';
import {
  context,
  publish,
  reassess,
  validate,
} from '../../packages/action/src/report.ts';
import {
  containerArgs,
  isolated,
} from '../../packages/action/src/isolation.ts';
import { fixture } from './github-fixture.ts';
describe('trusted workflow integration with injected GitHub and attempts', () => {
  it('binds a supported event and recomputes the measured pattern with P4 and source-bound P5 declarations', async () => {
    const f = await fixture();
    const event = {
      action: 'edited',
      repository: f.repository,
      pull_request: f.pr,
    };
    expect(eligible(event, f.p)).toEqual(f.pr);
    const ctx = await context(f.api, f.p, { ...f.trigger, pr: f.pr });
    expect(reassess(ctx, f.payload).decisions[0]).toMatchObject({
      verdict: 'Proven',
      evidenceIds: [
        'boundary/boundary/base-1',
        'boundary/boundary/base-2',
        'boundary/boundary/head-1',
        'boundary/boundary/head-2',
      ],
    });
    const { body } = await validate(f.api, f.p, f.trigger);
    expect(body).toContain('mismatch / pass');
    expect(body).toContain('partial');
    expect(body).not.toMatch(/@example|example\.invalid|click|CANARY|90000/);
  });
  it('creates once, repeats idempotently and updates one owned comment on a newer attempt', async () => {
    const f = await fixture();
    await publish(f.api, f.p, f.trigger);
    await publish(f.api, f.p, f.trigger);
    f.run.run_attempt = 2;
    f.trigger.attempt = 2;
    f.payload.identity.attempt = 2;
    f.setArtifact(f.payload);
    await publish(f.api, f.p, f.trigger);
    expect(f.comments).toHaveLength(1);
    expect(f.writes).toEqual([
      'POST issues/5/comments',
      'PATCH issues/comments/123',
    ]);
  });
  it('refuses an older publication after a newer one under the per-PR workflow lock', async () => {
    const f = await fixture();
    await publish(f.api, f.p, f.trigger);
    const comment = f.comments[0];
    if (!comment) throw new Error('SETUP');
    comment.body = comment.body.replace(' 100 1 -->', ' 101 1 -->');
    await expect(publish(f.api, f.p, f.trigger)).rejects.toThrow('OLDER_RUN');
    expect(
      readFileSync('.github/workflows/receipts-report.yml', 'utf8'),
    ).toContain('github.event.workflow_run.pull_requests[0].number');
  });
  it('surfaces ambiguous publication failure and reconciles an existing write on rerun', async () => {
    const f = await fixture();
    const write = f.api.write;
    f.api.write = async (...args) => {
      await write(...args);
      throw new Error('CONNECTION_LOST');
    };
    await expect(publish(f.api, f.p, f.trigger)).rejects.toThrow(
      'CONNECTION_LOST',
    );
    await publish(f.api, f.p, f.trigger);
    expect(f.writes).toHaveLength(1);
  });
});
it('selects a bounded disposable container with no host credentials or sockets', () => {
  const args = containerArgs('fixture', 'b'.repeat(64), '/trusted');
  for (const flag of [
    '--rm',
    '--network=none',
    '--pids-limit=128',
    '--memory=2g',
    '--cpus=1',
    '--user=65534:65534',
    '--read-only',
    '--cap-drop=ALL',
    '--security-opt=no-new-privileges',
  ])
    expect(args).toContain(flag);
  expect(args.filter((a) => a.startsWith('type=bind'))).toHaveLength(2);
  expect(args.join(' ')).not.toMatch(
    /docker.sock|GITHUB_TOKEN|--env|--privileged/,
  );
  if (process.platform !== 'linux')
    expect(() => isolated('b'.repeat(64))).toThrow('ISOLATION_UNAVAILABLE');
});
it('loads the standalone packaged entry and rejects missing runner context', () => {
  const run = spawnSync(process.execPath, ['packages/action/dist/action.mjs'], {
    env: {},
    encoding: 'utf8',
  });
  expect(run.status).toBe(1);
  expect(run.stderr.trim()).toBe(
    'RECEIPTS_ACTION_FAILED: eligibility, isolation, provenance or publication check failed.',
  );
});
it('checks bundle drift against a fresh independent build', () => {
  // Run from an isolated output directory, leaving the tracked bundle intact.
  const dir = mkdtempSync(join(tmpdir(), 'receipts-bundle-'));
  try {
    const target = join(dir, 'candidate.mjs');
    writeFileSync(target, 'drift');
    expect(() =>
      execFileSync(
        process.execPath,
        ['scripts/action-bundle.mjs', '--check', target],
        { stdio: 'pipe' },
      ),
    ).toThrow();
  } finally {
    rmSync(dir, { recursive: true });
  }
});
it('runs the bundled publisher with verified ancestry and rejects an invented historical oracle', () => {
  const run = spawnSync(process.execPath, ['tests/action/bundle-probe.ts'], {
    env: {},
    encoding: 'utf8',
    timeout: 15000,
  });
  expect(run.status, run.stderr).toBe(0);
  expect(run.stdout.match(/checked parent metadata/g)).toHaveLength(6);
  expect(run.stdout).toContain(
    '| Unproven | mismatch / pass | unsupported-oracle.',
  );
  expect(run.stdout).not.toContain('| Proven |');
});
