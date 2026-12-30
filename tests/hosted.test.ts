import { corrected, verifyUpload } from '../scripts/hosted.ts';
import {
  verifyReporter,
  verifyRevision,
  correctedPolicy,
} from '../scripts/corrected.ts';
import { syntheticPromotion } from './synthetic-promotion.mjs';
import { digest } from '../packages/action/src/archive.ts';

import { afterEach, expect, it, vi } from 'vitest';
import {
  captureAttempt,
  checkAttempt,
  hosted,
  readApi,
} from '../scripts/hosted.ts';
import { pagesUrl } from '../scripts/pages.ts';
import { publish } from '../packages/action/src/report.ts';
import { fixture } from './action/github-fixture.ts';

const cli = vi.hoisted(() =>
  vi.fn<
    (
      cmd: string,
      args: string[],
      options: { timeout: number; maxBuffer: number; stdio: string },
    ) => Buffer
  >(),
);
vi.mock('node:child_process', async (original) => ({
  ...(await original<typeof import('node:child_process')>()),
  execFileSync: cli,
}));
afterEach(() => {
  vi.unstubAllEnvs();
  cli.mockReset();
});

async function prepared() {
  const f = await fixture();
  f.routes.set('actions/runs/100/attempts/1', f.run);
  f.routes.set('actions/artifacts/9', f.artifact);
  f.routes.set(
    'contents/.github/workflows/receipts-evaluate.yml?ref=' + f.p.evaluator,
    { type: 'file', sha: f.workflow.sha },
  );
  await publish(f.api, f.p, f.trigger);
  return {
    ...f,
    api: {
      ...f.api,
      readComments: (pr: number) =>
        f.api.read('issues/' + pr + '/comments?per_page=100'),
    },
  };
}

it('captures the current owned advisory and reassesses its downloadable fixture without writing', async () => {
  const f = await prepared();
  const before = f.writes.length;
  const { measured, observation, bytes } = await captureAttempt(
    f.api,
    f.p,
    'boundary',
    100,
    1,
  );
  expect(measured.comment).toBe(123);
  expect(JSON.parse(bytes.toString('utf8'))).toEqual(f.payload);
  expect(observation).toMatchObject({
    caseId: 'boundary/boundary',
    verdict: 'Proven',
  });
  expect(f.writes).toHaveLength(before);
  await expect(
    checkAttempt(f.api, f.p, 'boundary', measured, {
      bytes,
      log: 'unverified upload',
    }),
  ).rejects.toThrow('ORIGINAL_UPLOAD');
  await expect(
    checkAttempt(f.api, f.p, 'already-green', measured),
  ).rejects.toThrow('DEMO_FIXTURE');
  await expect(
    checkAttempt(f.api, f.p, 'boundary', {
      ...measured,
      receiptDigest: '0'.repeat(64),
    }),
  ).rejects.toThrow('RECEIPT_DIGEST');
  const first = { scenario: 'boundary', attempts: [measured, measured] };
  expect(
    hosted.safeParse({ version: 1, policy: f.p, demos: [first, first] })
      .success,
  ).toBe(false);
});
it('requires the observed comment and matching historical run association', async () => {
  const f = await prepared();
  const [comment] = f.comments;
  if (!comment) throw new Error('MISSING_FIXTURE_COMMENT');
  comment.body = 'unrelated comment';
  await expect(captureAttempt(f.api, f.p, 'boundary', 100, 1)).rejects.toThrow(
    'CURRENT_ADVISORY',
  );
});
it('restricts public checks to the approved personal project URL', () => {
  expect(pagesUrl('Demo-owner/receipts')).toBe(
    'https://demo-owner.github.io/receipts/',
  );
  for (const slug of [
    'owner/other',
    'owner..example/receipts',
    'user@host/receipts',
  ])
    expect(() => pagesUrl(slug)).toThrow();
});

async function routine() {
  const f = await prepared();
  const { measured } = await captureAttempt(f.api, f.p, 'boundary', 100, 1);
  const [comment] = f.comments;
  if (!comment) throw new Error('MISSING_FIXTURE_COMMENT');
  f.writes.length = 0;
  async function verify() {
    try {
      return await checkAttempt(f.api, f.p, 'boundary', measured);
    } finally {
      expect(f.writes).toEqual([]);
    }
  }
  return { ...f, comment, measured, verify };
}

it.each([
  ['verdict', '| Proven |', '| Weak |'],
  ['reason', 'intended-assertion', 'base-already-green'],
  ['next step', 'Keep the bounded example.', 'Remove it.'],
  ['claim', 'claim-1', 'claim-2'],
  ['artifact', '/artifacts/9', '/artifacts/8'],
  ['observation label', '[Observations]', '[Other]'],
  ['head', '/tree/' + '2'.repeat(40), '/tree/other'],
  ['merge base', '/tree/' + '3'.repeat(40), '/tree/other'],
  ['attempt link', '/attempts/1', '/attempts/2'],
  [
    'status',
    'Coverage and mutation: not run.',
    'Coverage and mutation: passed.',
  ],
  ['missing section', '## Receipts advisory', ''],
  ['additional section', '## Receipts advisory', '## Receipts advisory\nextra'],
  ['attempt marker', '100 1 -->', '100 2 -->'],
  ['repository marker', '22 5 100', '23 5 100'],
])(
  'rejects an altered %s on routine verification',
  async (_, original, replacement) => {
    const f = await routine();
    expect(f.comment.body).toContain(original);
    f.comment.body = f.comment.body.replace(original, replacement);
    await expect(f.verify()).rejects.toThrow(/^CURRENT_ADVISORY$/);
  },
);

it('accepts the unchanged advisory with a newer base tip and 99 listed comments', async () => {
  const f = await routine();
  const latest = structuredClone(f.run);
  for (const link of latest.pull_requests) link.base.sha = '4'.repeat(40);
  f.routes.set('actions/runs/100', latest);
  f.routes.set('pulls/5', {
    ...f.pr,
    base: { ...f.pr.base, sha: '4'.repeat(40) },
  });
  for (let i = 0; i < 98; i++)
    f.comments.push({ ...f.comment, id: 200 + i, body: 'unrelated' });
  const result = await f.verify();
  expect(result.projection).toMatchObject({
    source: 'hosted',
    revisions: {
      head: f.pr.head.sha,
      baseTip: f.pr.base.sha,
      mergeBase: '3'.repeat(40),
    },
  });
});

it.each([
  'duplicate',
  'missing',
  'bot id',
  'login',
  'type',
  'issue',
  'recorded id',
  'edited after listing',
])('rejects uncertain advisory ownership or content: %s', async (change) => {
  const f = await routine();
  switch (change) {
    case 'duplicate':
      f.comments.push({
        ...f.comment,
        id: 124,
        body: f.comment.body.replace('100 1 -->', '99 1 -->'),
      });
      break;
    case 'missing':
      f.comments.pop();
      break;
    case 'bot id':
      f.comment.user.id++;
      break;
    case 'login':
      f.comment.user.login = 'other';
      break;
    case 'type':
      f.comment.user.type = 'User';
      break;
    case 'issue':
      f.comment.issue_url = 'https://api.github.com/repos/owner/repo/issues/6';
      break;
    case 'recorded id':
      f.measured.comment++;
      break;
    case 'edited after listing':
      f.routes.set('issues/comments/123', {
        ...f.comment,
        body: f.comment.body + 'x',
      });
      break;
  }
  await expect(f.verify()).rejects.toThrow(/^CURRENT_ADVISORY$/);
});

it.each([100, 101])('fails closed on a page of %i comments', async (count) => {
  const f = await routine();
  for (let i = 1; i < count; i++)
    f.comments.push({ ...f.comment, id: 200 + i, body: 'unrelated' });
  await expect(f.verify()).rejects.toThrow(/^COMMENT_LIST$/);
});

it('rejects an incomplete listing without echoing its contents', async () => {
  const f = await routine();
  f.routes.set('issues/5/comments?per_page=100', {
    truncated: true,
    items: f.comments,
  });
  await expect(f.verify()).rejects.toThrow(/^COMMENT_LIST$/);
});

it('rejects a newer run attempt even when the old advisory remains intact', async () => {
  const f = await routine();
  f.routes.set('actions/runs/100', { ...f.run, run_attempt: 2 });
  await expect(f.verify()).rejects.toThrow('STALE_ATTEMPT');
});

it('rejects a changed current PR head', async () => {
  const f = await routine();
  f.routes.set('pulls/5', {
    ...f.pr,
    head: { ...f.pr.head, sha: '4'.repeat(40) },
  });
  await expect(f.verify()).rejects.toThrow('PR_PROVENANCE');
});

it('sanitizes failed advisory reads', async () => {
  const f = await routine();
  f.routes.delete('issues/comments/123');
  await expect(f.verify()).rejects.toThrow(/^ADVISORY_READ$/);
});

it('verifies the second attempt after the original comment is updated in place', async () => {
  const f = await prepared();
  f.trigger.attempt = f.run.run_attempt = f.payload.identity.attempt = 2;
  f.routes.set('actions/runs/100/attempts/2', f.run);
  f.routes.set('actions/artifacts/9', f.setArtifact(f.payload));
  await publish(f.api, f.p, f.trigger);
  expect(f.writes).toEqual([
    'POST issues/5/comments',
    'PATCH issues/comments/123',
  ]);
  f.writes.length = 0;
  const { measured } = await captureAttempt(f.api, f.p, 'boundary', 100, 2);
  expect(measured.comment).toBe(123);
  await expect(
    checkAttempt(f.api, f.p, 'boundary', measured),
  ).resolves.toMatchObject({ attempt: 2 });
  expect(f.writes).toEqual([]);
});

const terminal = 'HTTP/2.0 200 OK\r\nContent-Type: application/json\r\n\r\n';
const list = 'issues/5/comments?per_page=100';

async function transport() {
  const f = await routine();
  vi.stubEnv('RECEIPTS_APPROVED_REPOSITORY', f.p.repository);
  const api = readApi(f.p.repository);
  const zip = await f.api.archive(9);
  const prefix = 'repos/' + f.p.repository + '/';
  const page = { headers: terminal, second: [{ ...f.comment, id: 124 }] };
  const failure = { path: '', code: '' };
  cli.mockImplementation((_, args) => {
    const path = args.at(-1)?.slice(prefix.length);
    if (!path) throw new Error('MISSING_PATH');
    if (path === failure.path)
      throw Object.assign(new Error('SYNTHETIC_CANARY'), {
        code: failure.code,
      });
    if (path === 'actions/artifacts/9/zip') return zip;
    if (path === list + '&page=2')
      return Buffer.from(JSON.stringify(page.second));
    const headers =
      path === list && args.includes('--include') ? page.headers : '';
    return Buffer.from(headers + JSON.stringify(f.routes.get(path)));
  });
  async function verify() {
    try {
      return await checkAttempt(api, f.p, 'boundary', f.measured);
    } finally {
      expect(f.writes).toEqual([]);
      for (const [cmd, args, options] of cli.mock.calls) {
        expect(cmd).toBe('gh');
        expect(args.slice(0, 5)).toEqual([
          'api',
          '--hostname',
          'github.com',
          '--method',
          'GET',
        ]);
        expect(args.at(-1)?.startsWith(prefix)).toBe(true);
        expect(options).toMatchObject({
          timeout: 30000,
          stdio: 'pipe',
          maxBuffer: args.at(-1)?.endsWith('/zip') ? 1049600 : 4194304,
        });
      }
    }
  }
  return { ...f, verify, api, page, zip, failure };
}

it.each([
  [
    'short next page',
    'HTTP/2 200 OK\r\nlInK: <https://api.github.com/repos/owner/repo/issues/5/comments?per_page=100&page=2>; rel="next"\r\n\r\n',
  ],
  ['malformed Link', 'HTTP/2 200 OK\nLink: ???\n\n'],
  ['conflicting headers', 'HTTP/2 200 OK\nLink: \nLINK: broken\n\n'],
  ['folded header', 'HTTP/2 200 OK\nX: x\n Link: broken\n\n'],
  ['bad status', 'HTTP/2 206 Partial Content\n\n'],
  ['no header collection', ''],
])('rejects %s without following links', async (_, headers) => {
  const f = await transport();
  f.page.headers = headers;
  await expect(f.verify()).rejects.toThrow(/^COMMENT_LIST$/);
  expect(
    cli.mock.calls.filter(([, args]) => args.at(-1)?.includes('/comments?')),
  ).toHaveLength(1);
  expect(cli.mock.calls.at(-1)?.[1]).toContain('--include');
});

it('accepts gh mixed line endings while rejecting a next Link in that format', async () => {
  const f = await transport();
  f.page.headers =
    'HTTP/2.0 200 OK\nContent-Type: application/json\r\nX-Test: 1\r\n\r\n';
  await expect(f.verify()).resolves.toMatchObject({ verdict: 'Proven' });
  f.page.headers =
    'HTTP/2.0 200 OK\nLink: <https://example.invalid/>; rel="next"\r\n\r\n';
  await expect(f.verify()).rejects.toThrow(/^COMMENT_LIST$/);
});

it('accepts a terminal first page including a copied marker from another user and forbids writes', async () => {
  const f = await transport();
  f.comments.push({
    ...f.comment,
    id: 124,
    user: { ...f.comment.user, id: 7 },
  });
  await expect(f.verify()).resolves.toMatchObject({ verdict: 'Proven' });
  const calls = cli.mock.calls.length;
  await expect(
    f.api.write('issues/5/comments', 'POST', 'fixture'),
  ).rejects.toThrow('READ_ONLY');
  expect(cli).toHaveBeenCalledTimes(calls);
});

it.each(['duplicate id', 'mixed issues', 'oversized row', 'malformed row'])(
  'rejects %s alongside a valid advisory',
  async (change) => {
    const f = await transport();
    const other = { ...f.comment, id: 124, body: 'different' };
    if (change === 'duplicate id') other.id = f.comment.id;
    if (change === 'mixed issues') other.issue_url += '1';
    if (change === 'oversized row') other.body = 'x'.repeat(65537);
    f.routes.set(list, [f.comment, change === 'malformed row' ? {} : other]);
    await expect(f.verify()).rejects.toThrow(
      change === 'mixed issues' ? /^CURRENT_ADVISORY$/ : /^COMMENT_LIST$/,
    );
  },
);

it.each([
  'workflow',
  'repository name',
  'head repository',
  'PR head',
  'PR head repo',
  'PR base repo',
  'PR number',
])('rejects latest run mismatch in %s', async (change) => {
  const f = await routine();
  const run = structuredClone(f.run);
  const [pr] = run.pull_requests;
  if (!pr) throw new Error('MISSING_PR');
  switch (change) {
    case 'workflow':
      run.workflow_id++;
      break;
    case 'repository name':
      run.repository = { ...run.repository, full_name: 'other/repo' };
      break;
    case 'head repository':
      run.head_repository = { ...run.head_repository, id: 23 };
      break;
    case 'PR head':
      pr.head.sha = '4'.repeat(40);
      break;
    case 'PR head repo':
      pr.head.repo = { ...pr.head.repo, id: 23 };
      break;
    case 'PR base repo':
      pr.base.repo = { ...pr.base.repo, id: 23 };
      break;
    case 'PR number':
      pr.number++;
      break;
  }
  f.routes.set('actions/runs/100', run);
  await expect(f.verify()).rejects.toThrow(/^STALE_ATTEMPT$/);
});

it('rejects changed current PR text even when the head is unchanged', async () => {
  const f = await routine();
  f.routes.set('pulls/5', { ...f.pr, body: 'changed' });
  await expect(f.verify()).rejects.toThrow(/^PR_PROVENANCE$/);
});

it.each([
  ['actions/runs/100/attempts/1', 'ETIMEDOUT', 'API_TIMEOUT'],
  ['pulls/5', 'ENOBUFS', 'API_SIZE'],
  ['actions/artifacts/9/zip', 'EIO', 'API_UNAVAILABLE'],
  ['actions/runs/100', 'EIO', 'ADVISORY_READ'],
  [list, 'EIO', 'ADVISORY_READ'],
  ['issues/comments/123', 'EIO', 'ADVISORY_READ'],
])('contains CLI failures at %s', async (path, code, expected) => {
  const f = await transport();
  Object.assign(f.failure, { path, code });
  await expect(f.verify()).rejects.toMatchObject({ message: expected });
  expect(cli.mock.calls.at(-1)?.[1].at(-1)).toBe(
    'repos/' + f.p.repository + '/' + path,
  );
});

it('rejects corrupted ZIP bytes before decoding', async () => {
  const f = await transport();
  f.zip.write('SYNTHETIC_CANARY');
  await expect(f.verify()).rejects.toThrow(/^ARCHIVE_INTEGRITY$/);
});

it('checks an archived first attempt without consulting the current run or comments', async () => {
  const f = await prepared();
  const { measured, bytes } = await captureAttempt(
    f.api,
    f.p,
    'boundary',
    100,
    1,
  );
  f.writes.length = 0;
  f.routes.delete('actions/runs/100');
  f.routes.delete(list);
  const prefix =
    'evaluate\tRun actions/upload-artifact@ea165f8d65b6e75b540449e92b4886f43607fa02\t';
  const log =
    prefix +
    'SHA256 digest of uploaded artifact zip is ' +
    measured.zipDigest +
    '\n' +
    prefix +
    'Artifact receipts-100-1.zip successfully finalized. Artifact ID 9';
  await expect(
    checkAttempt(f.api, f.p, 'boundary', measured, { bytes, log }),
  ).resolves.toMatchObject({ attempt: 1 });
  expect(f.writes).toEqual([]);
});

it('keeps the original ZIP bytes and checks attempt-specific upload proof', async () => {
  const f = await prepared();
  const { measured, zip } = await captureAttempt(
    f.api,
    f.p,
    'boundary',
    100,
    1,
  );
  expect(digest(zip)).toBe(measured.zipDigest);
  const prefix =
    'evaluate\tRun actions/upload-artifact@ea165f8d65b6e75b540449e92b4886f43607fa02\t';
  const log =
    prefix +
    'SHA256 digest of uploaded artifact zip is ' +
    measured.zipDigest +
    '\n' +
    prefix +
    'Artifact receipts-100-1.zip successfully finalized. Artifact ID 9';
  verifyUpload(log, measured);
  expect(() => verifyUpload(log.replace('100-1', '100-2'), measured)).toThrow(
    'ORIGINAL_UPLOAD',
  );
  expect(() => verifyUpload(log.replace('ID 9', 'ID 90'), measured)).toThrow(
    'ORIGINAL_UPLOAD',
  );
});
it('requires a separate promotion with four distinct reporter events', () => {
  const m = corrected.parse(syntheticPromotion());
  expect(corrected.safeParse(m.record).success).toBe(false);
  expect(corrected.safeParse({ ...m, path: 'foo' }).success).toBe(false);
  expect(
    corrected.safeParse({ ...m, publications: m.publications.slice(1) })
      .success,
  ).toBe(false);
  expect(
    correctedPolicy.safeParse({
      ...m.record.policy,
      evaluator: '0c685272067616582d6e94cd63a9a1cf506b490a',
    }).success,
  ).toBe(false);
});
it.each([
  'checkout',
  'reporter',
  'evaluation',
  'attempt',
  'commentUpdated',
] as const)('rejects wrong publication %s', (field) => {
  const m = corrected.parse(syntheticPromotion());
  const [a, b] = m.publications;
  if (!a || !b) throw Error('fixture');
  const change = {
    ...b,
    [field]:
      field === 'checkout'
        ? 'b'.repeat(40)
        : field === 'evaluation'
          ? 1
          : a[field],
  };
  expect(
    corrected.safeParse({
      ...m,
      publications: [a, change, ...m.publications.slice(2)],
    }).success,
  ).toBe(false);
});
it('requires the reporter checkout and an update during its own job', async () => {
  const f = await prepared();
  const [binding] = corrected.parse(syntheticPromotion()).publications;
  if (!binding) throw Error('fixture');
  f.routes.set('actions/runs/' + binding.reporter, {
    id: binding.reporter,
    workflow_id: 470570710,
    path: '.github/workflows/receipts-report.yml',
    event: 'workflow_run',
    run_attempt: 1,
    repository: { id: 1513962160, full_name: 'darshangm92/receipts' },
    head_sha: binding.checkout,
    head_branch: 'main',
    status: 'completed',
    conclusion: 'success',
    run_started_at: binding.commentUpdated,
    updated_at: binding.commentUpdated,
  });
  await verifyReporter(f.api, binding);
  await expect(
    verifyReporter(f.api, { ...binding, checkout: 'b'.repeat(40) }),
  ).rejects.toThrow();
  await expect(
    verifyReporter(f.api, {
      ...binding,
      commentUpdated: '2026-01-01T00:00:02Z',
    }),
  ).rejects.toThrow('CURRENT_ADVISORY');
});
it('rejects a revision of unrelated parentage', async () => {
  const f = await prepared();
  await expect(verifyRevision(f.api, '1'.repeat(40))).rejects.toThrow();
});
