import {
  correctedRoot,
  correctedPolicy,
  publication,
  seed,
  verifyReporter,
  verifyRevision,
} from './corrected.ts';
import { readFileSync, lstatSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { allocate } from './scratch.ts';
import { isDeepStrictEqual } from 'node:util';
import { z } from 'zod';
import {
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
import {
  Comment,
  markdown,
  Policy,
  reassess,
  validate,
} from '../packages/action/src/report.ts';
import {
  Identity,
  sourceHash,
  declarations,
  snapshot,
  workflowPath,
} from '../packages/action/src/snapshot.ts';
import { hash, sha } from '../packages/core/src/contracts/records.ts';
import { pins } from '../packages/core/src/evidence/profile.ts';
import { record as ledgerRecord } from '../apps/dashboard/src/ledger.ts';
import { isEntry } from './entry.ts';
import {
  childFailure,
  runVerification,
  sanitizedError,
} from './verification.ts';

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

interface HostedApi extends Api {
  // Resolves only after verifying the first page is terminal.
  readComments(pr: number): Promise<unknown>;
}

function github(args: string[], maxBuffer: number, timeout: number) {
  try {
    return execFileSync('gh', args, {
      maxBuffer,
      timeout,
      windowsHide: true,
      stdio: 'pipe',
    });
  } catch (error) {
    throw sanitizedError('API_' + childFailure(error));
  }
}

function decode(bytes: Buffer) {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    throw new Error('INVALID_RESPONSE');
  }
}

function json(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    throw new Error('INVALID_RESPONSE');
  }
}

function terminalPage(response: string) {
  // gh may use LF for the status line and CRLF for the fields.
  const boundary = /\r?\n\r?\n/.exec(response);
  requireCheck(boundary && boundary.index > 0, 'COMMENT_LIST');
  const [status, ...headers] = response.slice(0, boundary.index).split(/\r?\n/);
  requireCheck(
    status && /^HTTP\/(?:1\.1|2(?:\.0)?) 200(?: OK)?$/.test(status),
    'COMMENT_LIST',
  );
  // Page one has no previous page. Reject *any* Link rather than parse or
  // follow untrusted targets. Reject malformed and folded fields as well.
  for (const header of headers) {
    requireCheck(
      /^[A-Za-z0-9-]+:[\t\x20-\x7e]*$/.test(header) &&
        !/^(?:link|content-range|x-next-page|x-total-pages):/i.test(header),
      'COMMENT_LIST',
    );
  }
  return json(response.slice(boundary.index + boundary[0].length));
}

export function readApi(repository: string): HostedApi {
  requireCheck(repository === approvedRepository(), 'APPROVED_REPOSITORY');
  function get(path: string, maxBuffer: number, headers = false) {
    requireCheck(
      /^[A-Za-z0-9_/?=&.-]+$/.test(path) && !path.split('/').includes('..'),
      'API_PATH',
    );
    return github(
      [
        'api',
        '--hostname',
        'github.com',
        '--method',
        'GET',
        ...(headers ? ['--include'] : []),
        'repos/' + repository + '/' + path,
      ],
      maxBuffer,
      30000,
    );
  }
  return {
    async read(path) {
      return json(decode(get(path, 4 * limit)));
    },
    async readComments(pr) {
      const path = 'issues/' + integer.parse(pr) + '/comments?per_page=100';
      return terminalPage(decode(get(path, 4 * limit, true)));
    },
    async archive(id) {
      return get(
        'actions/artifacts/' + integer.parse(id) + '/zip',
        limit + 1024,
      );
    },
    async write() {
      throw new Error('READ_ONLY');
    },
  };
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

type AttemptRecord = z.infer<typeof attempt>;
type FirstCapture = { bytes: Buffer; log: string };

function matchesRun(
  run: z.infer<typeof historicalRun>,
  policy: Policy,
  id: Identity,
) {
  const [link] = run.pull_requests;
  const repoIdentity = { id: policy.id, full_name: policy.repository };
  return (
    isDeepStrictEqual(run.repository, repoIdentity) &&
    isDeepStrictEqual(run.head_repository, repoIdentity) &&
    run.id === id.run &&
    run.run_attempt === id.attempt &&
    run.workflow_id === id.workflow &&
    run.head_sha === id.head &&
    link.number === id.pr &&
    link.head.sha === id.head &&
    link.head.repo.id === policy.id &&
    link.base.repo.id === policy.id
  );
}

export function verifyUpload(
  log: string,
  record: Omit<AttemptRecord, 'comment'>,
) {
  const name =
    'receipts-' + record.identity.run + '-' + record.identity.attempt;
  const upload = log
    .split(/\r?\n/)
    .filter((line) =>
      line.startsWith(
        'evaluate\tRun actions/upload-artifact@ea165f8d65b6e75b540449e92b4886f43607fa02\t',
      ),
    );
  requireCheck(
    upload.some((line) =>
      line.endsWith(
        'SHA256 digest of uploaded artifact zip is ' + record.zipDigest,
      ),
    ) &&
      upload.some((line) =>
        line.endsWith(
          'Artifact ' +
            name +
            '.zip successfully finalized. Artifact ID ' +
            record.artifact,
        ),
      ),
    'ORIGINAL_UPLOAD',
  );
}
async function inspectAttempt(
  api: Api,
  policy: Policy,
  scenario: 'boundary' | 'already-green',
  record: Omit<AttemptRecord, 'comment'>,
  firstCapture?: FirstCapture,
) {
  const id = record.identity;
  const run = historicalRun.parse(
    await api.read('actions/runs/' + id.run + '/attempts/' + id.attempt),
  );
  const [link] = run.pull_requests;
  requireCheck(
    matchesRun(run, policy, id) && link.base.sha === id.base,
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
      (policy.id !== 1513962160 ||
        (id.pr > 2 &&
          id.base === seed &&
          id.mergeBase === seed &&
          id.workflow === 470570708 &&
          current.title ===
            (scenario === 'boundary'
              ? 'Fix the price for 10 units to 90000 paise in test boundary/boundary.'
              : 'Test already-green/already-green detects the old defect for quantityTotal(11) with expected 99000.') &&
          current.base.sha === seed &&
          !current.body &&
          current.head.ref ===
            (scenario === 'boundary'
              ? 'demo/corrected-01-ten'
              : 'demo/corrected-01-eleven'))) &&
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
      digest(data.files.head['src/pricing.ts'] ?? '') === pins.head &&
      data.files.head['src/policies.ts'] ===
        data.files.base['src/policies.ts'] &&
      digest(data.files.base['src/pricing.ts'] ?? '') === pins.base,
    'DEMO_FIXTURE',
  );
  const name = 'receipts-' + id.run + '-' + id.attempt;
  let bytes: Buffer;
  if (firstCapture) {
    requireCheck(id.attempt === 1, 'FIRST_CAPTURE_ONLY');
    verifyUpload(firstCapture.log, record);
    bytes = firstCapture.bytes;
  } else {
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
    bytes = receiptBytes(zip, record.zipDigest);
  }
  requireCheck(digest(bytes) === record.receiptDigest, 'RECEIPT_DIGEST');
  const payload = json(decode(bytes));
  const report = reassess({ pr, data, identity: id }, payload);
  const [decision] = report.decisions;
  requireCheck(
    report.decisions.length === 1 &&
      decision?.verdict ===
        (scenario === 'boundary' ? 'Proven' : 'Contradicted') &&
      decision.links.includes(data.tests[0].id) &&
      decision.rule === (scenario === 'boundary' ? 'fix' : 'detection') &&
      decision.ruleVersion === (scenario === 'boundary' ? '1.0.0' : '1.1.0') &&
      decision.evidenceIds.length === 4 &&
      report.evidence.length === 4 &&
      report.evidence.every(
        (e) =>
          decision.evidenceIds.includes(e.id) &&
          e.event.kind === 'assertion' &&
          e.event.actual ===
            (scenario === 'already-green'
              ? 99000
              : e.side === 'base'
                ? 100000
                : 90000),
      ),
    'DEMO_VERDICT',
  );
  return {
    body: markdown(report, id, policy.repository, record.artifact),
    caseId: data.tests[0].id,
    projection: ledgerRecord.parse({
      version: 1,
      id: 'hosted-' + scenario,
      source: 'hosted',
      originalDigest: record.receiptDigest,
      artifactDigest: record.zipDigest,
      run: id.run,
      attempt: id.attempt,
      pr: id.pr,
      revisions: { head: id.head, mergeBase: id.mergeBase, baseTip: id.base },
      ...report.optional,
      claims: [
        {
          id: decision.claimId,
          excerpt: declarations(pr, data).claims.find(
            (c) => c.id === decision.claimId,
          )?.excerpt,
          rule: decision.rule,
          ruleVersion: decision.ruleVersion,
          verdict: decision.verdict,
          reason: decision.reason,
          nextAction: decision.nextAction,
          status: decision.status,
          caseId: data.tests[0].id,
          target: data.tests[0].example.target,
          quantity: data.tests[0].example.args[0],
          expected: data.tests[0].example.expected,
          location: data.tests[0].path + ':' + report.checks[0]?.site.line,
          evidenceIds: decision.evidenceIds,
          observations: report.evidence
            .filter((e) => decision.evidenceIds.includes(e.id))
            .map((e) => {
              requireCheck(e.event.kind === 'assertion', 'HOSTED_ASSERTION');
              return {
                id: e.id,
                side: e.side,
                attempt: e.attempt,
                actual: e.event.actual,
                outcome: e.event.outcome,
              };
            }),
        },
      ],
    }),
    verdict: decision.verdict,
    run: id.run,
    attempt: id.attempt,
    receiptDigest: record.receiptDigest,
  };
}
// A full first page cannot establish uniqueness. Mirror the publisher's
// ownership boundary and reread the recorded target to catch intervening edits.
async function currentAdvisory(
  api: HostedApi,
  policy: Policy,
  id: Identity,
  body: string,
  recordedId?: number,
) {
  async function read(request: () => Promise<unknown>) {
    try {
      return await request();
    } catch (error) {
      if (
        error instanceof Error &&
        ['COMMENT_LIST', 'API_TIMEOUT', 'API_SIZE'].includes(error.message)
      )
        throw sanitizedError(error.message);
      // A failed transport or JSON parse can include untrusted response bytes.
      throw sanitizedError('ADVISORY_READ');
    }
  }
  const latest = historicalRun.safeParse(
    await read(() => api.read('actions/runs/' + id.run)),
  );
  requireCheck(
    latest.success && matchesRun(latest.data, policy, id),
    'STALE_ATTEMPT',
  );
  const listing = z
    .array(Comment)
    .max(99)
    .safeParse(await read(() => api.readComments(id.pr)));
  requireCheck(
    listing.success &&
      new Set(listing.data.map((c) => c.id)).size === listing.data.length,
    'COMMENT_LIST',
  );
  const url =
    'https://api.github.com/repos/' + policy.repository + '/issues/' + id.pr;
  requireCheck(
    listing.data.every((c) => c.issue_url === url),
    'CURRENT_ADVISORY',
  );
  const matches = listing.data.filter(
    (c) =>
      c.user.id === 41898282 &&
      c.user.type === 'Bot' &&
      c.user.login === 'github-actions[bot]' &&
      c.body.startsWith(
        '<!-- receipts-advisory-v1 ' + policy.id + ' ' + id.pr + ' ',
      ),
  );
  const [comment] = matches;
  requireCheck(
    matches.length === 1 &&
      comment?.body === body &&
      (recordedId === undefined || comment.id === recordedId),
    'CURRENT_ADVISORY',
  );
  const fresh = Comment.safeParse(
    await read(() => api.read('issues/comments/' + comment.id)),
  );
  requireCheck(
    fresh.success && isDeepStrictEqual(fresh.data, comment),
    'CURRENT_ADVISORY',
  );
  return comment.id;
}

export async function checkAttempt(
  api: HostedApi,
  policy: Policy,
  scenario: 'boundary' | 'already-green',
  record: AttemptRecord,
  firstCapture?: FirstCapture,
) {
  const { body, ...observation } = await inspectAttempt(
    api,
    policy,
    scenario,
    record,
    firstCapture,
  );
  // The rerun replaced the first advisory in place.
  if (!firstCapture)
    await currentAdvisory(api, policy, record.identity, body, record.comment);
  return observation;
}

export const corrected = z
  .strictObject({
    version: z.literal(2),
    record: hosted,
    publications: z.array(publication).length(4),
  })
  .refine(({ record, publications }) => {
    const attempts = record.demos.flatMap((d) => d.attempts);
    return (
      correctedPolicy.safeParse(record.policy).success &&
      new Set(publications.map((p) => p.reporter)).size === 4 &&
      attempts.every(({ identity: id }, i) => {
        const p = publications[i],
          prev = publications[i - 1];
        return (
          id.pr > 2 &&
          id.workflow === 470570708 &&
          id.base === seed &&
          id.mergeBase === seed &&
          p?.evaluation === id.run &&
          p.attempt === id.attempt &&
          p.checkout === id.evaluator &&
          (id.attempt === 1 ||
            (prev &&
              Date.parse(p.commentUpdated) > Date.parse(prev.commentUpdated)))
        );
      })
    );
  }, 'CORRECTED_BINDINGS');

function policyRecord() {
  const p = correctedPolicy.parse(reviewedJson(correctedRoot + 'policy.json'));
  requireCheck(p.repository === approvedRepository(), 'APPROVED_REPOSITORY');
  return p;
}

function evaluationLog(run: number, n: number, repository: string) {
  return decode(
    github(
      [
        'run',
        'view',
        String(run),
        '--attempt',
        String(n),
        '--repo',
        repository,
        '--log',
      ],
      4 * limit,
      60000,
    ),
  );
}

export async function verifyHosted() {
  const policy = policyRecord();
  const { record: m, publications } = corrected.parse(
    reviewedJson(correctedRoot + 'hosted.json'),
  );
  requireCheck(isDeepStrictEqual(policy, m.policy), 'RUN_PROVENANCE');
  const api = readApi(policy.repository);
  await verifyRevision(api, policy.evaluator);
  for (const d of m.demos) {
    for (const t of d.attempts) {
      const { run, attempt: n } = t.identity;
      const binding = publications.find(
        (p) => p.evaluation === run && p.attempt === n,
      );
      requireCheck(binding, 'RUN_PROVENANCE');
      const dir = correctedRoot + d.scenario + '/';
      const archived = readFileSync(dir + 'attempt-' + n + '.json');
      const log = evaluationLog(run, n, policy.repository);
      const { projection, ...summary } = await checkAttempt(
        api,
        policy,
        d.scenario,
        t,
        n === 1 ? { bytes: archived, log } : undefined,
      );
      requireCheck(
        digest(archived) === t.receiptDigest,
        'ARCHIVED_RECEIPT_DRIFT',
      );
      if (n === 2) {
        verifyUpload(log, t);
        requireCheck(
          isDeepStrictEqual(projection, reviewedJson(dir + 'projection.json')),
          'PROJECTION_DRIFT',
        );
        z.object({ updated_at: z.literal(binding.commentUpdated) }).parse(
          await api.read('issues/comments/' + t.comment),
        );
      }
      await verifyReporter(api, binding);
      console.log(summary);
    }
  }
}
export async function captureAttempt(
  api: HostedApi,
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
  const comment = await currentAdvisory(api, policy, id, body);
  const zip = await api.archive(a.id);
  requireCheck(zip.length === a.size_in_bytes, 'ARTIFACT_SIZE');
  const bytes = receiptBytes(zip, a.digest.slice(7));
  const measured = attempt.parse({
    identity: id,
    artifact: a.id,
    zipDigest: a.digest.slice(7),
    receiptDigest: digest(bytes),
    comment,
  });
  const { body: expected, ...observation } = await inspectAttempt(
    api,
    policy,
    scenario,
    measured,
  );
  requireCheck(expected === body, 'CURRENT_ADVISORY');
  return { measured, observation, bytes, zip };
}
async function main() {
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
    const policy = policyRecord();
    const api = readApi(policy.repository);
    await verifyRevision(api, policy.evaluator);
    const { measured, observation, bytes, zip } = await captureAttempt(
      api,
      policy,
      scenario,
      run,
      n,
    );
    const folder = allocate('reports').root;
    writeFileSync(join(folder, 'artifact.zip'), zip, { flag: 'wx' });
    writeFileSync(join(folder, 'receipt.json'), bytes, { flag: 'wx' });
    writeFileSync(
      join(folder, 'capture.json'),
      JSON.stringify({ measured, observation }, null, 2) + '\n',
      { flag: 'wx' },
    );
    verifyUpload(evaluationLog(run, n, policy.repository), measured);
    console.log('Validated attempt saved in', folder);
  }
}
if (isEntry(import.meta)) await runVerification(main);
