import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { chromium } from '@playwright/test';
import { z } from 'zod';
import { integer } from '../packages/action/src/github.ts';
import { requireCheck, digest } from '../packages/action/src/archive.ts';
import { sha } from '../packages/core/src/contracts/records.ts';
import { index, record, reviewedIndex } from '../apps/dashboard/src/ledger.ts';
import { approvedRepository, readApi, reviewedJson } from './hosted.ts';
import { isEntry } from './entry.ts';
import { runVerification } from './verification.ts';

import { journey } from './journeys.ts';
import { reviewedAssets, manifestPath } from './pages-assets.ts';
import { correctedRecord } from './public-ledger.ts';
import { correctedRoot } from './corrected.ts';

export function pagesUrl(repository: string) {
  const match = /^([a-z\d](?:[a-z\d-]{0,37}[a-z\d])?)\/receipts$/i.exec(
    repository,
  );
  requireCheck(match, 'PROJECT_PAGES_DESTINATION');
  return 'https://' + match[1]?.toLowerCase() + '.github.io/receipts/';
}

export const deploymentRecord = z.strictObject({
  version: z.literal(2),
  repository: z.literal(1513962160),
  commit: sha,
  id: integer,
  run: integer,
  index: z.literal(reviewedIndex),
  inventory: z.string().regex(/^[a-f0-9]{64}$/),
});
export function checkDeployment(
  deploy: z.infer<typeof deploymentRecord>,
  current: unknown,
  latest: unknown,
  run: unknown,
) {
  const url = pagesUrl('darshangm92/receipts');
  z.object({
    id: z.literal(deploy.id),
    sha: z.literal(deploy.commit),
    environment: z.literal('github-pages'),
    repository_url: z.literal(
      'https://api.github.com/repos/darshangm92/receipts',
    ),
  }).parse(current);
  const status = z
    .object({
      state: z.literal('success'),
      environment_url: z.literal(url),
      log_url: z.string(),
    })
    .parse(latest);
  requireCheck(
    status.log_url.startsWith(
      'https://github.com/darshangm92/receipts/actions/runs/' +
        deploy.run +
        '/job/',
    ),
    'DEPLOYMENT_RUN',
  );
  z.object({
    id: z.literal(deploy.run),
    workflow_id: z.literal(470570704),
    event: z.literal('workflow_dispatch'),
    head_sha: z.literal(deploy.commit),
    head_branch: z.literal('main'),
    run_attempt: z.literal(1),
    conclusion: z.literal('success'),
    repository: z.object({ id: z.literal(1513962160) }),
  }).parse(run);
}

export async function publicBytes(res: Response, bytes: Buffer, path: string) {
  const type = res.headers.get('content-type')?.split(';')[0];
  const types: Record<string, string[]> = {
    js: ['application/javascript', 'text/javascript'],
    css: ['text/css'],
    html: ['text/html'],
    svg: ['image/svg+xml'],
    txt: ['text/plain'],
    json: ['application/json'],
  };
  requireCheck(
    res.status === 200 &&
      !res.redirected &&
      type &&
      types[path.split('.').at(-1) ?? '']?.includes(type),
    'PUBLIC_TYPE',
  );
  requireCheck(res.ok && res.body, 'PUBLIC_ASSET');
  let size = 0;
  const reader = res.body.getReader();
  for (;;) {
    const { done, value: chunk } = await reader.read();
    if (done) break;
    const next = size + chunk.length;
    requireCheck(
      next <= bytes.length && bytes.subarray(size, next).equals(chunk),
      'PUBLIC_BYTES',
    );
    size = next;
  }
  requireCheck(size === bytes.length, 'PUBLIC_LENGTH');
}
const anonymous = { redirect: 'error', credentials: 'omit' } as const;
export async function verifyPages() {
  const m = correctedRecord();
  const deploy = deploymentRecord.parse(
    reviewedJson(correctedRoot + 'pages.json'),
  );
  requireCheck(
    deploy.inventory === digest(readFileSync(manifestPath)),
    'INVENTORY_DIGEST',
  );
  const files = reviewedAssets();
  requireCheck(
    m.policy.repository === approvedRepository(),
    'APPROVED_REPOSITORY',
  );
  const url = pagesUrl(m.policy.repository);
  const api = readApi(m.policy.repository);
  const [current] = z
    .array(z.unknown())
    .length(1)
    .parse(await api.read('deployments?environment=github-pages&per_page=1'));
  const [status] = z
    .array(z.unknown())
    .length(1)
    .parse(await api.read('deployments/' + deploy.id + '/statuses?per_page=1'));
  checkDeployment(
    deploy,
    current,
    status,
    await api.read('actions/runs/' + deploy.run),
  );
  const root = resolve('apps/dashboard/dist');
  const localIndex = readFileSync(resolve(root, 'ledger/index.json'));
  requireCheck(digest(localIndex) === reviewedIndex, 'UNREVIEWED_INDEX');
  const entries = index.parse(JSON.parse(localIndex.toString('utf8'))).records;
  const rows = entries.map((e) => {
    const bytes = readFileSync(resolve(root, 'ledger', e.path));
    const row = record.parse(JSON.parse(bytes.toString('utf8')));
    requireCheck(
      digest(bytes) === e.digest && row.id === e.id && row.source === e.source,
      'LEDGER_RECORD',
    );
    return row;
  });
  const links = m.demos.map((d) => {
    const { identity: id, zipDigest, receiptDigest } = d.attempts[1];
    const row = rows.find((r) => r.source === 'hosted' && r.pr === id.pr);
    requireCheck(
      row?.source === 'hosted' &&
        row.run === id.run &&
        row.attempt === id.attempt &&
        row.artifactDigest === zipDigest &&
        row.originalDigest === receiptDigest &&
        row.revisions.head === id.head &&
        row.revisions.baseTip === id.base &&
        row.revisions.mergeBase === id.mergeBase,
      'HOSTED_LEDGER_IDENTITY',
    );
    const [claim] = row.claims;
    requireCheck(
      claim &&
        claim.verdict ===
          (d.scenario === 'boundary' ? 'Proven' : 'Contradicted') &&
        claim.ruleVersion === (d.scenario === 'boundary' ? '1.0.0' : '1.1.0') &&
        claim.observations.length === 4 &&
        claim.quantity === (d.scenario === 'boundary' ? 10 : 11),
      'HOSTED_LEDGER_CLAIM',
    );
    return { claim, row };
  });

  for (const path of ['', ...files.map((f) => f.path)]) {
    const name = path || 'index.html';
    const res = await fetch(url + path, {
      ...anonymous,
      signal: AbortSignal.timeout(15000),
    });
    await publicBytes(res, readFileSync(resolve(root, name)), name);
  }
  for (const { row, claim } of links) {
    const repo = 'https://github.com/' + m.policy.repository;
    for (const target of [
      repo + '/pull/' + row.pr,
      repo +
        '/blob/' +
        row.revisions.head +
        '/fixtures/mini-cpq/' +
        claim.location.replace(':', '#L'),
    ]) {
      const res = await fetch(target, {
        ...anonymous,
        signal: AbortSignal.timeout(15000),
      });
      await res.body?.cancel();
      requireCheck(res.status === 200, 'PUBLIC_SOURCE_LINK');
    }
  }
  const browser = await chromium.launch();
  try {
    for (const width of [1280, 375]) {
      const ctx = await browser.newContext({
        serviceWorkers: 'block',
        reducedMotion: 'reduce',
      });
      await ctx.route('**/*', (route) =>
        route.request().url().startsWith(url)
          ? route.continue()
          : route.abort(),
      );
      await journey(await ctx.newPage(), url, width, true);
      await ctx.close();
      console.log('Signed-out Chromium passed', width);
    }
    console.log(
      'Public assets',
      files.length,
      'deployment',
      deploy.id,
      deploy.commit,
      url,
    );
  } finally {
    await browser.close();
  }
}
if (isEntry(import.meta)) await runVerification(verifyPages);
