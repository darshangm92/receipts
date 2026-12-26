import { it, expect } from 'vitest';
import { archive, fixture } from '../action/github-fixture.ts';
import {
  digest,
  limit,
  receiptBytes,
} from '../../packages/action/src/archive.ts';
import { eligible } from '../../packages/action/src/main.ts';
import {
  context,
  publish,
  validate,
} from '../../packages/action/src/report.ts';
import { github } from '../../packages/action/src/github.ts';
import { vi } from 'vitest';

it.each([
  'fork',
  'wrong-action',
  'wrong-base',
  'outsider',
  'closed',
  'other-repository',
])('excludes %s before execution', async (kind) => {
  const f = await fixture(),
    pr = structuredClone(f.pr);
  const event = {
    action: 'opened',
    repository: { ...f.repository },
    pull_request: { ...pr, state: 'open', author_association: 'OWNER' },
  };
  if (kind === 'fork')
    event.pull_request.head.repo = { ...f.repository, id: 88 };
  if (kind === 'wrong-action') event.action = 'closed';
  if (kind === 'wrong-base') event.pull_request.base.ref = 'else';
  if (kind === 'outsider') event.pull_request.author_association = 'NONE';
  if (kind === 'closed') event.pull_request.state = 'closed';
  if (kind === 'other-repository') event.repository.id++;
  expect(eligible(event, f.p)).toBeUndefined();
});
it.each([
  'repository',
  'workflow',
  'path',
  'event',
  'attempt',
  'head',
  'base',
  'association',
  'conclusion',
  'content',
  'merge',
  'truncated',
  'config',
  'link',
  'rename',
  'collision',
  'blob',
])('refuses %s provenance before any write', async (kind) => {
  const f = await fixture();
  switch (kind) {
    case 'repository':
      f.run.head_repository = { ...f.repository, id: 9 };
      break;
    case 'workflow':
      f.run.workflow_id++;
      break;
    case 'path':
      f.run.path = 'untrusted';
      break;
    case 'event':
      f.run.event = 'push';
      break;
    case 'attempt':
      f.trigger.attempt = 0;
      break;
    case 'head':
      f.run.head_sha = 'e'.repeat(40);
      break;
    case 'base':
      f.pr.base.sha = 'c'.repeat(40);
      break;
    case 'association':
      f.run.pull_requests.push(...f.run.pull_requests);
      break;
    case 'conclusion':
      f.run.conclusion = 'cancelled';
      break;
    case 'content':
      f.routes.set(
        'contents/.github/workflows/receipts-evaluate.yml?ref=main',
        { sha: 'd'.repeat(40), type: 'file' },
      );
      break;
    case 'merge':
      f.payload.identity.mergeBase = f.pr.head.sha;
      f.setArtifact(f.payload);
      break;
    case 'truncated':
      f.headTree.truncated = true;
      break;
    case 'config':
      f.headTree.tree.push({
        ...f.test,
        path: '.github/workflows/untrusted.yml',
      });
      break;
    case 'link':
      f.test.mode = '120000';
      break;
    case 'rename':
      f.test.path = 'fixtures/mini-cpq/../test.ts';
      break;
    case 'collision':
      f.headTree.tree.push({ ...f.test, path: f.test.path.toUpperCase() });
      break;
    case 'blob':
      f.routes.set('git/blobs/' + f.test.sha, {
        sha: f.test.sha,
        size: 1,
        content: 'YQ==',
        encoding: 'base64',
      });
      break;
  }
  await expect(publish(f.api, f.p, f.trigger)).rejects.toThrow();
  expect(f.writes).toEqual([]);
});
it.each([
  'destination',
  'verdict',
  'command',
  'markdown',
  'version',
  'source',
  'manifest',
  'assertion',
  'count',
  'digest',
  'size',
  'wrong-run',
])('rejects %s artifact alterations', async (kind) => {
  const f = await fixture();
  if (['destination', 'verdict', 'command', 'markdown'].includes(kind))
    f.setArtifact({ ...f.payload, [kind]: 'untrusted' });
  if (kind === 'version') f.setArtifact({ ...f.payload, version: 2 });
  if (kind === 'source') f.pr.title += ' edit';
  if (kind === 'manifest') {
    f.payload.manifest.tests = [];
    f.setArtifact(f.payload);
  }
  if (kind === 'assertion') {
    const first = f.payload.observations[0]?.head[0];
    if (first?.kind === 'assertion') first.actual++;
    f.setArtifact(f.payload);
  }
  if (kind === 'count') f.setArtifact({ ...f.payload, observations: [] });
  if (kind === 'digest') f.artifact.digest = 'sha256:' + '0'.repeat(64);
  if (kind === 'size') f.artifact.size_in_bytes = limit + 1025;
  if (kind === 'wrong-run') f.artifact.workflow_run.id++;
  await expect(publish(f.api, f.p, f.trigger)).rejects.toThrow();
  expect(f.writes).toEqual([]);
});
it.each(['stored', 'deflate', 'descriptor'])(
  'reads a single bounded %s member',
  (kind) => {
    const bytes = Buffer.from('public');
    const zip = archive(bytes, kind !== 'stored', kind === 'descriptor');
    expect(receiptBytes(zip, digest(zip))).toEqual(bytes);
  },
);
it.each([
  'traversal',
  'local-name',
  'symlink',
  'directory',
  'oversize',
  'prefix',
  'extra',
  'crc',
  'multi',
  'flags',
  'descriptor',
  'inflation',
])('refuses %s archive', (kind) => {
  let zip = archive(Buffer.from('payload'), true, kind === 'descriptor');
  const c = zip.readUInt32LE(zip.length - 6);
  if (kind === 'traversal') zip.write('../other.dat', c + 46);
  if (kind === 'local-name') zip.write('elsewhere.js', 30);
  if (kind === 'symlink') zip.writeUInt32LE(0xa1ff0000, c + 38);
  if (kind === 'directory') zip.writeUInt32LE(0x10, c + 38);
  if (kind === 'oversize') zip.writeUInt32LE(limit + 1, c + 24);
  if (kind === 'prefix') zip = Buffer.concat([Buffer.from('a'), zip]);
  if (kind === 'extra') zip.writeUInt16LE(2, c + 30);
  if (kind === 'crc') {
    zip.writeUInt32LE(5, 14);
    zip.writeUInt32LE(5, c + 16);
  }
  if (kind === 'multi') zip.writeUInt16LE(2, zip.length - 12);
  if (kind === 'flags') zip.writeUInt16LE(1, c + 8);
  if (kind === 'descriptor') zip.writeUInt32LE(0, c - 4);
  if (kind === 'inflation') {
    zip.writeUInt32LE(1, 22);
    zip.writeUInt32LE(1, c + 24);
  }
  expect(() => receiptBytes(zip, digest(zip))).toThrow();
});
it('preserves another author’s marker and rechecks individual comment ownership', async () => {
  const f = await fixture();
  const report = await validate(f.api, f.p, f.trigger);
  f.comments.push({
    id: 88,
    body: report.body,
    user: { ...f.user, id: 99 },
    issue_url: 'https://api.github.com/repos/owner/repo/issues/5',
  });
  await publish(f.api, f.p, f.trigger);
  expect(f.writes).toEqual(['POST issues/5/comments']);
  f.routes.set('issues/comments/123', f.comments[0]);
  await expect(publish(f.api, f.p, f.trigger)).rejects.toThrow(
    'COMMENT_CHANGED',
  );
});
it('rejects duplicate owned markers and ambiguous pagination', async () => {
  const f = await fixture();
  await publish(f.api, f.p, f.trigger);
  f.comments.push(...f.comments);
  await expect(publish(f.api, f.p, f.trigger)).rejects.toThrow(
    'DUPLICATE_COMMENT',
  );
  while (f.comments.length < 100) f.comments.push(...f.comments);
  await expect(publish(f.api, f.p, f.trigger)).rejects.toThrow();
});
it('checks freshness after a simulated concurrent change', async () => {
  const f = await fixture(),
    read = f.api.read;
  f.api.read = async (path) => {
    if (path.startsWith('issues/')) f.pr.title += ' changed';
    return read(path);
  };
  await expect(publish(f.api, f.p, f.trigger)).rejects.toThrow(
    'STALE_PUBLICATION',
  );
  expect(f.writes).toEqual([]);
});
it('rejects a stale source event', async () => {
  const f = await fixture();
  await expect(
    context(f.api, f.p, { ...f.trigger, pr: { ...f.pr, body: 'old' } }),
  ).rejects.toThrow('STALE_EVENT');
});
it.each([
  'https://example.invalid/file',
  'https://name.blob.core.windows.net.example.invalid/test',
  'http://name.blob.core.windows.net/test',
  'https://user@name.blob.core.windows.net/test',
])('rejects an untrusted download redirect %s', async (url) => {
  const spy = vi
    .spyOn(globalThis, 'fetch')
    .mockResolvedValue(
      new Response(null, { status: 302, headers: { location: url } }),
    );
  try {
    await expect(github('owner/repo', 'test-only').archive(9)).rejects.toThrow(
      'ARCHIVE_HOST',
    );
    expect(spy).toHaveBeenCalledTimes(1);
  } finally {
    spy.mockRestore();
  }
});
