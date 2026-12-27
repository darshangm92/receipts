import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, lstatSync } from 'node:fs';
import { z } from 'zod';
import { requireCheck } from './archive.ts';
import { github, integer, Pr, repo, sameRepo } from './github.ts';
import {
  collect,
  context,
  Policy,
  publish,
  reassess,
  validate,
} from './report.ts';
import { isolated } from './isolation.ts';

export function eligible(event: unknown, policy: Policy) {
  const envelope = z
    .object({
      action: z.enum(['opened', 'reopened', 'synchronize', 'edited']),
      repository: repo,
      pull_request: z.unknown(),
    })
    .safeParse(event);
  if (!envelope.success) return;
  const { repository, pull_request } = envelope.data;
  const pr = Pr.safeParse(pull_request);
  if (
    pr.success &&
    repository.id === policy.id &&
    repository.full_name === policy.repository &&
    sameRepo(pr.data, policy.id, policy.repository, policy.branch)
  )
    return pr.data;
}
export async function main(env: NodeJS.ProcessEnv) {
  const mode = z
    .enum(['evaluate', 'validate', 'publish'])
    .parse(env.INPUT_MODE);
  const p = Policy.parse({
    repository: env.GITHUB_REPOSITORY,
    id: Number(env.GITHUB_REPOSITORY_ID),
    branch: env.RECEIPTS_BASE,
    reportBranch: env.RECEIPTS_REPORT_BRANCH,
    evaluator: env.RECEIPTS_EVALUATOR,
    image: env.RECEIPTS_IMAGE,
  });
  const file = z.string().min(1).parse(env.GITHUB_EVENT_PATH);
  requireCheck(
    lstatSync(file).isFile() && lstatSync(file).size <= 1048576,
    'EVENT_SIZE',
  );
  const event: unknown = JSON.parse(readFileSync(file, 'utf8'));
  const api = github(p.repository, z.string().min(1).parse(env.INPUT_TOKEN));
  if (mode === 'evaluate') {
    requireCheck(env.GITHUB_EVENT_NAME === 'pull_request', 'EVENT_KIND');
    const pr = eligible(event, p);
    if (!pr) {
      console.log('Skipped ineligible PR.');
      return;
    }
    requireCheck(
      execFileSync('git', ['rev-parse', 'HEAD'], {
        encoding: 'utf8',
      }).trim() === p.evaluator,
      'EVALUATOR_PIN',
    );
    const attempt = isolated(p.image);
    const trigger = {
      pr,
      run: integer.parse(Number(env.GITHUB_RUN_ID)),
      attempt: integer.parse(Number(env.GITHUB_RUN_ATTEMPT)),
    };
    const ctx = await context(api, p, trigger);
    const payload = collect(ctx, attempt);
    const summary = reassess(ctx, payload);
    writeFileSync('receipt.json', JSON.stringify(payload), { flag: 'wx' });
    if (env.GITHUB_STEP_SUMMARY)
      writeFileSync(
        env.GITHUB_STEP_SUMMARY,
        'Receipts advisory: ' +
          summary.overall.status +
          ' (' +
          summary.overall.total +
          ' claims).\n',
        { flag: 'a' },
      );
  } else {
    requireCheck(
      env.GITHUB_EVENT_NAME === 'workflow_run' &&
        env.GITHUB_REF === 'refs/heads/' + (p.reportBranch ?? p.branch),
      'REPORT_EVENT',
    );
    const data = z
      .object({
        action: z.literal('completed'),
        repository: repo,
        workflow_run: z.object({
          id: integer,
          run_attempt: integer,
          conclusion: z.literal('success'),
          event: z.literal('pull_request'),
        }),
      })
      .parse(event);
    requireCheck(
      data.repository.id === p.id && data.repository.full_name === p.repository,
      'REPORT_REPOSITORY',
    );
    const trigger = {
      run: data.workflow_run.id,
      attempt: data.workflow_run.run_attempt,
    };
    if (mode === 'publish') await publish(api, p, trigger);
    else await validate(api, p, trigger);
  }
}
