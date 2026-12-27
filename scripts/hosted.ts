import { readFileSync, lstatSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { allocate } from './scratch.ts';
import { isDeepStrictEqual } from 'node:util';
import { z } from 'zod';
import {
  github,
  integer,
  Pr,
  repo,
  sameRepo,
  slug,
  type Api,
} from '../packages/action/src/github.ts';
import {
  requireCheck,
  digest,
  receiptBytes,
  limit,
} from '../packages/action/src/archive.ts';
import { Policy, reassess, validate } from '../packages/action/src/report.ts';
import {
  Identity,
  sourceHash,
  snapshot,
  workflowPath,
} from '../packages/action/src/snapshot.ts';
import { hash, sha } from '../packages/core/src/contracts/records.ts';
import { pins } from '../packages/core/src/evidence/profile.ts';
import { isEntry } from './entry.ts';

const attempt = z.strictObject({
  identity: Identity,
  artifact: integer,
  zipDigest: hash,
  receiptDigest: hash,
  comment: integer,
});
const demo = z.strictObject({
  scenario: z.enum(['boundary', 'already-green']),
  attempts: z.tuple([attempt, attempt]),
});
export const hosted = z
  .strictObject({
    version: z.literal(1),
    policy: Policy.strict(),
    demos: z.tuple([demo, demo]),
  })
  .superRefine((m, ctx) => {
    const [a, b] = m.demos;
    const ids = m.demos.flatMap((d) => d.attempts.map((t) => t.artifact));
    if (
      a.scenario === b.scenario ||
      a.attempts[0].identity.pr === b.attempts[0].identity.pr ||
      a.attempts[0].identity.run === b.attempts[0].identity.run ||
      a.attempts[0].comment === b.attempts[0].comment ||
      new Set(ids).size !== 4
    )
      ctx.addIssue({ code: 'custom', message: 'DISTINCT_DEMOS_REQUIRED' });
    for (const {
      attempts: [first, second],
    } of m.demos) {
      if (
        first.identity.attempt !== 1 ||
        second.identity.attempt !== 2 ||
        first.comment !== second.comment ||
        !isDeepStrictEqual(first.identity, {
          ...second.identity,
          attempt: 1,
        }) ||
        first.identity.repository !== m.policy.id ||
        first.identity.evaluator !== m.policy.evaluator ||
        first.identity.image !== m.policy.image
      )
        ctx.addIssue({ code: 'custom', message: 'RERUN_IDENTITY' });
    }
  });

export function reviewedJson(path: string): unknown {
  requireCheck(
    lstatSync(path).isFile() && lstatSync(path).size <= 65536,
    'REVIEW_RECORD_SIZE',
  );
  return JSON.parse(readFileSync(path, 'utf8'));
}
export function approvedRepository() {
  return slug.parse(process.env.RECEIPTS_APPROVED_REPOSITORY);
}

const ref = z.object({ sha, repo: z.object({ id: integer }) });
const historicalRun = z.object({
  id: integer,
  run_attempt: integer,
  workflow_id: integer,
  path: z.literal(workflowPath),
  event: z.literal('pull_request'),
  status: z.literal('completed'),
  conclusion: z.literal('success'),
  repository: repo,
  head_repository: repo,
  head_sha: sha,
  pull_requests: z.tuple([z.object({ number: integer, head: ref, base: ref })]),
});
const artifact = z.object({
  id: integer,
  name: z.string(),
  expired: z.literal(false),
  digest: z.string(),
  size_in_bytes: z
    .int()
    .positive()
    .max(limit + 1024),
  workflow_run: z.object({
    id: integer,
    repository_id: integer,
    head_repository_id: integer,
    head_sha: sha,
  }),
});

export async function checkAttempt(
  api: Api,
  policy: Policy,
  scenario: 'boundary' | 'already-green',
  record: z.infer<typeof attempt>,
) {
  const id = record.identity;
  const run = historicalRun.parse(
    await api.read('actions/runs/' + id.run + '/attempts/' + id.attempt),
  );
  const [link] = run.pull_requests;
  const repoIdentity = { id: policy.id, full_name: policy.repository };
  requireCheck(
    isDeepStrictEqual(run.repository, repoIdentity) &&
      isDeepStrictEqual(run.head_repository, repoIdentity) &&
      run.id === id.run &&
      run.run_attempt === id.attempt &&
      run.workflow_id === id.workflow &&
      run.head_sha === id.head &&
      link.number === id.pr &&
      link.head.sha === id.head &&
      link.base.sha === id.base &&
      link.head.repo.id === policy.id &&
      link.base.repo.id === policy.id,
    'RUN_PROVENANCE',
  );
  const workflow = z
    .object({ id: integer, path: z.literal(workflowPath) })
    .parse(await api.read('actions/workflows/receipts-evaluate.yml'));
  const trusted = z
    .object({ type: z.literal('file'), sha })
    .parse(
      await api.read('contents/' + workflowPath + '?ref=' + policy.evaluator),
    );
  const current = Pr.parse(await api.read('pulls/' + id.pr));
  requireCheck(
    workflow.id === id.workflow &&
      current.number === id.pr &&
      sameRepo(current, policy.id, policy.repository, policy.branch) &&
      current.head.sha === id.head &&
      sourceHash(current) === id.source,
    'PR_PROVENANCE',
  );
  // The default branch may have advanced after promotion. Recover its historical
  // tip from the independently checked attempt, keeping the current PR identity.
  const pr = { ...current, base: { ...current.base, sha: link.base.sha } };
  const data = await snapshot(api, pr, trusted.sha);
  requireCheck(
    data.mergeBase === id.mergeBase &&
      data.tests.length === 1 &&
      data.tests[0] &&
      digest(data.tests[0].after) === pins[scenario] &&
      digest(data.files.base['src/pricing.ts'] ?? '') === pins.base,
    'DEMO_FIXTURE',
  );
  const name = 'receipts-' + id.run + '-' + id.attempt;
  const a = artifact.parse(
    await api.read('actions/artifacts/' + record.artifact),
  );
  requireCheck(
    a.id === record.artifact &&
      a.name === name &&
      a.digest === 'sha256:' + record.zipDigest &&
      a.workflow_run.id === id.run &&
      a.workflow_run.head_sha === id.head &&
      a.workflow_run.repository_id === policy.id &&
      a.workflow_run.head_repository_id === policy.id,
    'ARTIFACT_IDENTITY',
  );
  const zip = await api.archive(a.id);
  requireCheck(zip.length === a.size_in_bytes, 'ARTIFACT_SIZE');
  const bytes = receiptBytes(zip, record.zipDigest);
  requireCheck(digest(bytes) === record.receiptDigest, 'RECEIPT_DIGEST');
  const payload: unknown = JSON.parse(
    new TextDecoder('utf-8', { fatal: true }).decode(bytes),
  );
  const report = reassess({ pr, data, identity: id }, payload);
  const [decision] = report.decisions;
  requireCheck(
    report.decisions.length === 1 &&
      decision?.verdict ===
        (scenario === 'boundary' ? 'Proven' : 'Contradicted') &&
      decision.links.includes(data.tests[0].id),
    'DEMO_VERDICT',
  );
  return {
    caseId: data.tests[0].id,
    verdict: decision.verdict,
    run: id.run,
    attempt: id.attempt,
    receiptDigest: record.receiptDigest,
  };
}
export async function verifyHosted() {
  const m = hosted.parse(reviewedJson('evidence/release/hosted.json'));
  requireCheck(
    m.policy.repository === approvedRepository(),
    'APPROVED_REPOSITORY',
  );
  const token = process.env.GH_TOKEN;
  requireCheck(token, 'READ_TOKEN_REQUIRED');
  const api = github(m.policy.repository, token);
  for (const d of m.demos) {
    for (const t of d.attempts)
      console.log(await checkAttempt(api, m.policy, d.scenario, t));
    const { comment, identity: id } = d.attempts[1];
    const c = z
      .object({
        id: integer,
        issue_url: z.string(),
        body: z.string().max(65536),
        user: z.object({
          id: z.literal(41898282),
          type: z.literal('Bot'),
          login: z.literal('github-actions[bot]'),
        }),
      })
      .parse(await api.read('issues/comments/' + comment));
    requireCheck(
      c.id === comment &&
        c.issue_url ===
          'https://api.github.com/repos/' +
            m.policy.repository +
            '/issues/' +
            id.pr &&
        c.body.startsWith(
          '<!-- receipts-advisory-v1 ' +
            id.repository +
            ' ' +
            id.pr +
            ' ' +
            id.run +
            ' ' +
            id.attempt +
            ' -->\n',
        ),
      'OWNED_COMMENT',
    );
  }
}
export async function captureAttempt(
  api: Api,
  policy: Policy,
  scenario: 'boundary' | 'already-green',
  run: number,
  n: number,
) {
  const { id, body } = await validate(api, policy, { run, attempt: n });
  const name = 'receipts-' + run + '-' + n;
  const {
    artifacts: [a],
  } = z
    .object({ total_count: z.literal(1), artifacts: z.tuple([artifact]) })
    .parse(await api.read('actions/runs/' + run + '/artifacts?name=' + name));
  const comments = z
    .array(
      z.object({
        id: integer,
        issue_url: z.string(),
        user: z.object({ id: integer, login: z.string(), type: z.string() }),
        body: z.string().max(65536),
      }),
    )
    .max(99)
    .parse(await api.read('issues/' + id.pr + '/comments?per_page=100'));
  const matches = comments.filter(
    (c) =>
      c.user.id === 41898282 &&
      c.user.type === 'Bot' &&
      c.user.login === 'github-actions[bot]' &&
      c.issue_url ===
        'https://api.github.com/repos/' +
          policy.repository +
          '/issues/' +
          id.pr &&
      c.body.startsWith(
        '<!-- receipts-advisory-v1 ' + policy.id + ' ' + id.pr + ' ',
      ),
  );
  const [comment] = matches;
  requireCheck(
    matches.length === 1 && comment?.body === body,
    'CURRENT_ADVISORY',
  );
  const bytes = receiptBytes(await api.archive(a.id), a.digest.slice(7));
  const measured = attempt.parse({
    identity: id,
    artifact: a.id,
    zipDigest: a.digest.slice(7),
    receiptDigest: digest(bytes),
    comment: comment.id,
  });
  const observation = await checkAttempt(api, policy, scenario, measured);
  return { measured, observation, bytes };
}
if (isEntry(import.meta)) {
  const args = process.argv.slice(2);
  if (args.length === 0) await verifyHosted();
  else {
    const [, scenario, run, n] = z
      .tuple([
        z.literal('--capture'),
        demo.shape.scenario,
        z.coerce.number().pipe(integer),
        z.coerce.number().pipe(z.union([z.literal(1), z.literal(2)])),
      ])
      .parse(args);
    const policy = Policy.strict().parse(
      reviewedJson('evidence/release/policy.json'),
    );
    requireCheck(
      policy.repository === approvedRepository() && process.env.GH_TOKEN,
      'APPROVED_READ_ACCESS',
    );
    const { measured, observation, bytes } = await captureAttempt(
      github(policy.repository, process.env.GH_TOKEN),
      policy,
      scenario,
      run,
      n,
    );
    const folder = allocate('reports').root;
    writeFileSync(join(folder, 'receipt.json'), bytes, { flag: 'wx' });
    writeFileSync(
      join(folder, 'capture.json'),
      JSON.stringify({ measured, observation }, null, 2) + '\n',
      { flag: 'wx' },
    );
    console.log('Validated attempt saved in', folder);
  }
}
