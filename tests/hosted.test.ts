import { expect, it } from 'vitest';
import { captureAttempt, checkAttempt, hosted } from '../scripts/hosted.ts';
import { pagesUrl } from '../scripts/pages.ts';
import { publish } from '../packages/action/src/report.ts';
import { fixture } from './action/github-fixture.ts';

async function prepared() {
  const f = await fixture();
  f.routes.set('actions/runs/100/attempts/1', f.run);
  f.routes.set('actions/artifacts/9', f.artifact);
  f.routes.set(
    'contents/.github/workflows/receipts-evaluate.yml?ref=' + f.p.evaluator,
    { type: 'file', sha: f.workflow.sha },
  );
  await publish(f.api, f.p, f.trigger);
  return f;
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
