import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import {
  inventory,
  verifyArchive,
  inputs,
  manifestPath,
} from '../../scripts/pages-assets.ts';
import {
  correctedRecord,
  reviewedEvidence,
  verifyLedger,
} from '../../scripts/public-ledger.ts';
import { correctedRoot } from '../../scripts/corrected.ts';
import {
  publicBytes,
  checkDeployment,
  deploymentRecord,
} from '../../scripts/pages.ts';
import { reviewedIndex } from '../../apps/dashboard/src/ledger.ts';

const read = (f: string) => readFileSync(correctedRoot + f);
it('binds the approved dashboard inputs and rejects historical P9', () => {
  expect(JSON.parse(readFileSync(manifestPath, 'utf8')).inputs).toBe(inputs());
  expect(() => verifyLedger('evidence/release/historical-ledger')).toThrow();
  expect(() =>
    reviewedEvidence(
      'hosted.json',
      readFileSync('evidence/release/hosted.json'),
    ),
  ).toThrow();
});
const pair = correctedRecord().demos[0].attempts;
it.each([
  ['wrong PR', '"pr": 3', '"pr": 4'],
  ['wrong reporter', '52727779388', '52727779389'],
  ['wrong checkout', pair[0].identity.evaluator, '1'.repeat(40)],
  [
    'wrong base',
    '"base": "' + pair[0].identity.base,
    '"base": "' + '1'.repeat(40),
  ],
  [
    'wrong merge base',
    '"mergeBase": "' + pair[0].identity.mergeBase,
    '"mergeBase": "' + '1'.repeat(40),
  ],
])('rejects synthetic %s', (_, from, to) => {
  const bytes = read('hosted.json').toString();
  expect(bytes).toContain(from);
  expect(() =>
    reviewedEvidence('hosted.json', Buffer.from(bytes.replace(from, to))),
  ).toThrow('CORRECTED_EVIDENCE_DRIFT');
});
it.each([
  ['boundary/attempt-1.json', 'boundary/attempt-2.json'],
  ['already-green/attempt-2.json', 'boundary/attempt-2.json'],
  ['boundary/projection.json', 'already-green/projection.json'],
] as const)('rejects %s as %s', (from, to) => {
  expect(() => reviewedEvidence(to, read(from))).toThrow();
});
it.each([
  ['1.1.0', '1.0.0'],
  ['hosted"', 'local"'],
  ['99000', '99001'],
  ['"observations": [', '"observations": [{},'],
])('rejects projection drift at %s', (from, to) => {
  const name = 'already-green/projection.json';
  const raw = read(name).toString();
  expect(raw).toContain(from);
  expect(() =>
    reviewedEvidence(name, Buffer.from(raw.replace(from, to))),
  ).toThrow();
});

// Synthetic deployment and HTTP controls. No live requests.
const deploy = deploymentRecord.parse({
  version: 2,
  repository: 1513962160,
  commit: '1'.repeat(40),
  id: 1,
  run: 2,
  index: reviewedIndex,
  inventory: 'a'.repeat(64),
});
const current = {
  id: 1,
  sha: deploy.commit,
  environment: 'github-pages',
  repository_url: 'https://api.github.com/repos/darshangm92/receipts',
};
const status = {
  state: 'success',
  environment_url: 'https://darshangm92.github.io/receipts/',
  log_url: 'https://github.com/darshangm92/receipts/actions/runs/2/job/3',
};
const run = {
  id: 2,
  workflow_id: 470570704,
  event: 'workflow_dispatch',
  head_sha: deploy.commit,
  head_branch: 'main',
  run_attempt: 1,
  conclusion: 'success',
  repository: { id: 1513962160 },
};
it('requires a matching Pages run, repository, deployment and project URL', () => {
  checkDeployment(deploy, current, status, run);
  for (const change of [
    { id: 2 },
    { sha: '2'.repeat(40) },
    { environment: 'test' },
    { repository_url: 'https://example.com' },
  ])
    expect(() =>
      checkDeployment(deploy, { ...current, ...change }, status, run),
    ).toThrow();
  for (const change of [
    { state: 'pending' },
    { environment_url: status.environment_url + 'x' },
    { log_url: 'https://example.com' },
  ])
    expect(() =>
      checkDeployment(deploy, current, { ...status, ...change }, run),
    ).toThrow();
  for (const change of [
    { head_sha: '2'.repeat(40) },
    { run_attempt: 2 },
    { workflow_id: 1 },
    { repository: { id: 1 } },
  ])
    expect(() =>
      checkDeployment(deploy, current, status, { ...run, ...change }),
    ).toThrow();
  expect(
    deploymentRecord.safeParse({ ...deploy, index: '0'.repeat(64) }).success,
  ).toBe(false);
});
it.each([
  [404, '{}'],
  [302, '{}'],
  [200, '{'],
  [200, '{} '],
  [200, '[]'],
] as const)('rejects response %i %s', async (code, body) => {
  await expect(
    publicBytes(
      new Response(body, {
        status: code,
        headers: { 'content-type': 'application/json' },
      }),
      Buffer.from('{}'),
      'index.json',
    ),
  ).rejects.toThrow();
});
it('checks MIME and exact length', async () => {
  const data = Buffer.from('{}');
  await publicBytes(
    new Response('{}', {
      headers: { 'content-type': 'application/json; charset=utf-8' },
    }),
    data,
    'index.json',
  );
  await expect(
    publicBytes(new Response('{}'), data, 'index.json'),
  ).rejects.toThrow();
});
const root = 'apps/dashboard/public';
const files = inventory(root);
const tar = execFileSync('tar', ['-C', root, '-cf', '-', '.']);
function checksum(b: Buffer) {
  b.fill(32, 148, 156);
  const sum = b.subarray(0, 512).reduce((a, n) => a + n, 0);
  b.write(sum.toString(8).padStart(6, '0') + '\0 ', 148);
  return b;
}
it('accepts only a complete reviewed tar', () => {
  verifyArchive(tar, files);
  for (const changed of [
    tar.subarray(512),
    Buffer.concat([tar, tar]),
    Buffer.concat([tar.subarray(0, 512), tar]),
    tar.subarray(0, 513),
    Buffer.alloc(1024),
  ])
    expect(() => verifyArchive(changed, files)).toThrow();
  expect(() => verifyArchive(tar, files.slice(1))).toThrow();
  expect(() => verifyArchive(tar, [...files, ...files])).toThrow();
});
it.each(['1', '2', '3', '4', '5', '6', 'x', 'g', 'L', 'K'])(
  'rejects archive entry type %s',
  (type) => {
    const b = Buffer.from(tar);
    // Give directory entries an unreviewed name, even with a valid checksum.
    b.write('./extra/');
    b.write(type, 156);
    expect(() => verifyArchive(checksum(b), files)).toThrow();
  },
);
it.each([
  '/absolute',
  '../escape',
  'ledger/../../escape',
  'C:/escape',
  'ledger/evil.js',
])('rejects unsafe member %s', (path) => {
  const b = Buffer.from(tar);
  b.write(path);
  expect(() => verifyArchive(checksum(b), files)).toThrow();
  expect(() => verifyArchive(tar, [{ path, size: 1, sha256: '' }])).toThrow(
    'UNSAFE_PATH',
  );
});
it.each([157, 345, 148])('rejects ambiguous header field at %i', (i) => {
  const b = Buffer.from(tar);
  b[i] = 88;
  expect(() => verifyArchive(i === 148 ? b : checksum(b), files)).toThrow();
});
it('rejects a modified payload, nonzero padding and appended data', () => {
  const at = tar.indexOf(readFileSync(root + '/ledger/index.json'));
  expect(at).toBeGreaterThan(0);
  for (const offset of [
    at,
    at + readFileSync(root + '/ledger/index.json').length,
    tar.length - 1,
  ]) {
    const b = Buffer.from(tar);
    b[offset] = 1;
    expect(() => verifyArchive(b, files)).toThrow();
  }
});
