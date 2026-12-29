import { isDeepStrictEqual } from 'node:util';
import { z } from 'zod';
import {
  assessClaims,
  type Assessment,
} from '../../core/src/contracts/assessment.ts';
import { hash, sha } from '../../core/src/contracts/records.ts';
import { digest, limit, receiptBytes, requireCheck } from './archive.ts';
import { integer, repo, Pr, sameRepo, slug, type Api } from './github.ts';
import { Observation, type Attempt } from './isolation.ts';
import {
  Identity,
  declarations,
  snapshot,
  sourceHash,
  workflowPath,
  type Snapshot,
} from './snapshot.ts';

export const Policy = z.object({
  repository: slug,
  id: integer,
  branch: z.string().regex(/^[a-zA-Z0-9_-]{1,100}$/),
  reportBranch: z
    .string()
    .regex(/^[a-zA-Z0-9_-]{1,100}$/)
    .optional(),
  evaluator: sha,
  image: hash,
});
export type Policy = z.infer<typeof Policy>;
const association = z.object({
  number: integer,
  head: z.object({ sha, repo: z.object({ id: integer }) }),
  base: z.object({ sha, repo: z.object({ id: integer }) }),
});
const Run = z.object({
  id: integer,
  run_attempt: integer,
  event: z.literal('pull_request'),
  workflow_id: integer,
  path: z.literal(workflowPath),
  head_sha: sha,
  repository: repo,
  head_repository: repo,
  pull_requests: z.tuple([association]),
  status: z.string(),
  conclusion: z.string().nullable(),
});
export type Trigger = { run: number; attempt: number; pr?: Pr };
export async function context(api: Api, policy: Policy, trigger: Trigger) {
  const run = Run.parse(
    await api.read('actions/runs/' + integer.parse(trigger.run)),
  );
  requireCheck(
    run.id === trigger.run &&
      run.run_attempt === trigger.attempt &&
      run.repository.id === policy.id &&
      run.head_repository.id === policy.id &&
      run.repository.full_name === policy.repository &&
      run.head_repository.full_name === policy.repository,
    'RUN_IDENTITY',
  );
  if (!trigger.pr)
    requireCheck(
      run.status === 'completed' && run.conclusion === 'success',
      'RUN_CONCLUSION',
    );
  const wf = z
    .object({
      id: integer,
      path: z.literal(workflowPath),
      state: z.literal('active'),
    })
    .parse(await api.read('actions/workflows/receipts-evaluate.yml'));
  requireCheck(wf.id === run.workflow_id, 'WORKFLOW_ID');
  const trusted = z
    .object({ sha, type: z.literal('file') })
    .parse(
      await api.read(
        'contents/' +
          workflowPath +
          '?ref=' +
          (policy.reportBranch ?? policy.branch),
      ),
    );
  const [link] = run.pull_requests;
  const pr = Pr.parse(await api.read('pulls/' + link.number));
  requireCheck(
    pr.number === link.number &&
      sameRepo(pr, policy.id, policy.repository, policy.branch) &&
      link.base.repo.id === policy.id &&
      link.head.repo.id === policy.id &&
      link.base.sha === pr.base.sha &&
      link.head.sha === pr.head.sha &&
      run.head_sha === pr.head.sha,
    'STALE_PR',
  );
  if (trigger.pr)
    requireCheck(isDeepStrictEqual(pr, trigger.pr), 'STALE_EVENT');
  const data = await snapshot(api, pr, trusted.sha);
  const identity = Identity.parse({
    version: 1,
    repository: policy.id,
    pr: pr.number,
    run: run.id,
    attempt: run.run_attempt,
    workflow: wf.id,
    base: pr.base.sha,
    head: pr.head.sha,
    mergeBase: data.mergeBase,
    source: sourceHash(pr),
    evaluator: policy.evaluator,
    image: policy.image,
  });
  return { pr, data, identity };
}
type Context = Awaited<ReturnType<typeof context>>;
function manifest(s: Snapshot) {
  const sums = (files: Record<string, string>) =>
    Object.fromEntries(
      Object.entries(files).map(([p, bytes]) => [p, digest(bytes)]),
    );
  return {
    base: sums(s.files.base),
    head: sums(s.files.head),
    tests: s.tests.map((t) => t.testBlob),
  };
}
const files = z.strictObject({
  'src/pricing.ts': hash.optional(),
  'src/policies.ts': hash.optional(),
});
const pair = z.tuple([Observation, Observation]);
const Payload = z.strictObject({
  version: z.literal(1),
  identity: Identity,
  manifest: z.strictObject({
    base: files,
    head: files,
    tests: z.array(sha).min(1).max(10),
  }),
  observations: z
    .array(z.strictObject({ blob: sha, base: pair, head: pair }))
    .min(1)
    .max(10),
});
export function collect(ctx: Context, attempt: Attempt) {
  return Payload.parse({
    version: 1,
    identity: ctx.identity,
    manifest: manifest(ctx.data),
    observations: ctx.data.tests.map((t) => ({
      blob: t.testBlob,
      base: [attempt(ctx.data, t, 'base'), attempt(ctx.data, t, 'base')],
      head: [attempt(ctx.data, t, 'head'), attempt(ctx.data, t, 'head')],
    })),
  });
}
export function reassess(ctx: Context, input: unknown) {
  const payload = Payload.parse(input);
  requireCheck(
    isDeepStrictEqual(payload.identity, ctx.identity) &&
      isDeepStrictEqual(payload.manifest, manifest(ctx.data)) &&
      payload.observations.length === ctx.data.tests.length,
    'STALE_PAYLOAD',
  );
  const tests = ctx.data.tests.map((t, i) => {
    const row = payload.observations[i];
    requireCheck(row?.blob === t.testBlob, 'TEST_BLOB');
    for (const event of [...row.base, ...row.head])
      if (event.kind === 'assertion')
        requireCheck(
          isDeepStrictEqual(event.call, t.example) &&
            event.expected === t.example.expected &&
            (event.outcome === 'pass') === (event.expected === event.actual),
          'OBSERVATION_INTEGRITY',
        );
    return {
      id: t.id,
      title: t.title,
      path: t.path,
      before: t.before,
      after: t.after,
      base: row.base,
      head: row.head,
      baseDigest: digest(ctx.data.files.base['src/pricing.ts'] ?? ''),
    };
  });
  return assessClaims({
    version: 1,
    declarations: declarations(ctx.pr, ctx.data),
    tests,
  });
}
const marker = '<!-- receipts-advisory-v1 ';
export function markdown(
  assessment: Assessment,
  id: Identity,
  repository: string,
  artifact: number,
) {
  const root = 'https://github.com/' + slug.parse(repository);
  const run = root + '/actions/runs/' + id.run;
  const lines = [
    marker +
      id.repository +
      ' ' +
      id.pr +
      ' ' +
      id.run +
      ' ' +
      id.attempt +
      ' -->',
    '## Receipts advisory',
    'Scope: changed direct Vitest assertions, two attempts per revision. ' +
      assessment.overall.status +
      '.',
    Object.entries(assessment.overall.counts)
      .map(([v, n]) => v + ' ' + n)
      .join(' · '),
    '',
    '| Claim | Verdict | Base / head | Reason and next step |',
    '| --- | --- | --- | --- |',
  ];
  for (const d of assessment.decisions) {
    const states = assessment.checks
      .filter((c) => d.links.includes(c.id))
      .map((c) => c.base + ' / ' + c.head);
    lines.push(
      '| ' +
        d.claimId +
        ' | ' +
        d.verdict +
        ' | ' +
        (states.join(', ') || 'unavailable') +
        ' | ' +
        d.reason +
        '. ' +
        d.nextAction +
        ' |',
    );
  }
  lines.push(
    '',
    'Coverage and mutation: not run.',
    'Reproduce by rerunning the pinned evaluation for these revisions.',
    '[Comparison base](' +
      root +
      '/tree/' +
      id.mergeBase +
      ') · [Head](' +
      root +
      '/tree/' +
      id.head +
      ') · [Attempt](' +
      run +
      '/attempts/' +
      id.attempt +
      ') · [Observations](' +
      run +
      '/artifacts/' +
      integer.parse(artifact) +
      ')',
  );
  return lines.join('\n');
}
const Artifact = z.object({
  id: integer,
  name: z.string(),
  expired: z.literal(false),
  size_in_bytes: z
    .int()
    .positive()
    .max(limit + 1024),
  digest: z.string().regex(/^sha256:[a-f0-9]{64}$/),
  workflow_run: z.object({
    id: integer,
    repository_id: integer,
    head_repository_id: integer,
    head_sha: sha,
  }),
});
export async function validate(api: Api, p: Policy, t: Trigger) {
  const ctx = await context(api, p, t);
  const name = 'receipts-' + t.run + '-' + t.attempt;
  const response = z
    .object({ total_count: z.literal(1), artifacts: z.tuple([Artifact]) })
    .parse(await api.read('actions/runs/' + t.run + '/artifacts?name=' + name));
  const [a] = response.artifacts,
    w = a.workflow_run;
  requireCheck(
    a.name === name &&
      w.id === t.run &&
      w.repository_id === p.id &&
      w.head_repository_id === p.id &&
      w.head_sha === ctx.identity.head,
    'ARTIFACT_IDENTITY',
  );
  const zip = await api.archive(a.id);
  requireCheck(zip.length === a.size_in_bytes, 'ARTIFACT_SIZE');
  const bytes = receiptBytes(zip, a.digest.slice(7));
  const assessment = reassess(
    ctx,
    JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes)),
  );
  return {
    id: ctx.identity,
    body: markdown(assessment, ctx.identity, p.repository, a.id),
  };
}
export const Comment = z.object({
  id: integer,
  user: z.object({ id: integer, login: z.string(), type: z.string() }),
  body: z.string().max(65536),
  issue_url: z.string(),
});
export async function publish(api: Api, p: Policy, t: Trigger) {
  const { id, body } = await validate(api, p, t);
  const path = 'issues/' + id.pr + '/comments';
  const prefix = marker + p.id + ' ' + id.pr + ' ';
  const owned = (c: z.infer<typeof Comment>) =>
    c.user.id === 41898282 &&
    c.user.login === 'github-actions[bot]' &&
    c.user.type === 'Bot' &&
    c.issue_url ===
      'https://api.github.com/repos/' + p.repository + '/issues/' + id.pr &&
    c.body.startsWith(prefix);
  const comments = z
    .array(Comment)
    .max(99)
    .parse(await api.read(path + '?per_page=100'));
  const matches = comments.filter(owned);
  requireCheck(matches.length <= 1, 'DUPLICATE_COMMENT');
  const current = matches[0];
  // Workflow concurrency serializes cooperating publishers per PR. Read live state
  // again immediately before writing. Ambiguous POST failures never retry blindly.
  requireCheck(
    isDeepStrictEqual((await context(api, p, t)).identity, id),
    'STALE_PUBLICATION',
  );
  async function write(target: string, method: 'PATCH' | 'POST') {
    // The graph and the owned-comment read may take time. Refresh the
    // destination after those reads, even if the head SHA stayed constant.
    const live = Pr.parse(await api.read('pulls/' + id.pr));
    requireCheck(
      live.number === id.pr &&
        sameRepo(live, p.id, p.repository, p.branch) &&
        live.base.sha === id.base &&
        live.head.sha === id.head &&
        sourceHash(live) === id.source,
      'STALE_PUBLICATION',
    );
    await api.write(target, method, body);
  }
  if (current) {
    const target = 'issues/comments/' + current.id;
    const fresh = Comment.parse(await api.read(target));
    requireCheck(
      fresh.id === current.id && owned(fresh) && fresh.body === current.body,
      'COMMENT_CHANGED',
    );
    const stamp = /^(\d+) (\d+) -->\n/.exec(fresh.body.slice(prefix.length));
    requireCheck(
      stamp &&
        (Number(stamp[1]) < t.run ||
          (Number(stamp[1]) === t.run && Number(stamp[2]) <= t.attempt)),
      'OLDER_RUN',
    );
    if (fresh.body !== body) await write(target, 'PATCH');
  } else await write(path, 'POST');
}
