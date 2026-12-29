import { readFileSync, readdirSync } from 'node:fs';
import { relative, resolve, sep } from 'node:path';
import { chromium, expect } from '@playwright/test';
import { z } from 'zod';
import { integer } from '../packages/action/src/github.ts';
import { requireCheck, digest } from '../packages/action/src/archive.ts';
import { sha } from '../packages/core/src/contracts/records.ts';
import { index, record, reviewedIndex } from '../apps/dashboard/src/ledger.ts';
import { approvedRepository, hosted, readApi, reviewedJson } from './hosted.ts';
import { isEntry } from './entry.ts';
import { runVerification } from './verification.ts';

export function pagesUrl(repository: string) {
  const match = /^([a-z\d](?:[a-z\d-]{0,37}[a-z\d])?)\/receipts$/i.exec(
    repository,
  );
  requireCheck(match, 'PROJECT_PAGES_DESTINATION');
  return 'https://' + match[1]?.toLowerCase() + '.github.io/receipts/';
}
export async function verifyPages() {
  const m = hosted.parse(reviewedJson('evidence/release/hosted.json'));
  const deploy = z
    .strictObject({ version: z.literal(1), commit: sha, id: integer })
    .parse(reviewedJson('evidence/release/pages.json'));
  requireCheck(
    m.policy.repository === approvedRepository(),
    'APPROVED_REPOSITORY',
  );
  const url = pagesUrl(m.policy.repository);
  const api = readApi(m.policy.repository);
  const deployment = z
    .object({ id: integer, sha, environment: z.literal('github-pages') })
    .parse(await api.read('deployments/' + deploy.id));
  const [status] = z
    .array(z.object({ state: z.string(), environment_url: z.string() }))
    .nonempty()
    .parse(await api.read('deployments/' + deploy.id + '/statuses?per_page=1'));
  requireCheck(
    deployment.id === deploy.id &&
      deployment.sha === deploy.commit &&
      status?.state === 'success' &&
      new URL(status.environment_url).href === url,
    'PAGES_DEPLOYMENT',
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
        claim.quantity === (d.scenario === 'boundary' ? 10 : 11),
      'HOSTED_LEDGER_CLAIM',
    );
    return { route: '#/receipts/' + row.id + '/' + claim.id, claim, row };
  });
  for (const entry of readdirSync(root, {
    recursive: true,
    withFileTypes: true,
  })) {
    if (entry.isDirectory()) continue;
    requireCheck(entry.isFile(), 'UNEXPECTED_BUILD_ENTRY');
    const path = resolve(entry.parentPath, entry.name);
    const rel = relative(root, path).split(sep).join('/');
    const bytes = readFileSync(path);
    const res = await fetch(new URL(rel, url), {
      redirect: 'error',
      credentials: 'omit',
      signal: AbortSignal.timeout(15000),
    });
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
  const browser = await chromium.launch();
  try {
    const ctx = await browser.newContext({ serviceWorkers: 'block' });
    await ctx.route('**/*', (route) =>
      route.request().url().startsWith(url) ? route.continue() : route.abort(),
    );
    const page = await ctx.newPage();
    await page.goto(url);
    await expect(
      page.getByRole('heading', { name: 'Quote calculator' }),
    ).toBeVisible();
    for (const { route, claim, row } of links) {
      await page.goto(url + route);
      for (let pass = 0; pass < 2; pass++) {
        if (pass) await page.reload();
        await expect(
          page.getByText('Hosted workflow', { exact: true }),
        ).toBeVisible();
        await expect(
          page.getByText(claim.caseId, { exact: true }),
        ).toBeVisible();
        await expect(page.getByRole('table')).toBeVisible();
        await expect(
          page.locator('.badge').filter({ hasText: claim.verdict }),
        ).toBeVisible();
      }
      await page.getByText('Source and reproduction', { exact: true }).click();
      const source =
        'https://github.com/' +
        m.policy.repository +
        '/blob/' +
        row.revisions.head +
        '/fixtures/mini-cpq/' +
        claim.location.replace(':', '#L');
      await expect(
        page.getByRole('link', { name: 'Test at PR head' }),
      ).toHaveAttribute('href', source);
      const res = await fetch(source, {
        redirect: 'error',
        credentials: 'omit',
        signal: AbortSignal.timeout(15000),
      });
      await res.body?.cancel();
      requireCheck(res.ok, 'PUBLIC_SOURCE_LINK');
      await expect(
        page.getByRole('link', { name: 'Download receipt JSON' }),
      ).toHaveAttribute(
        'href',
        '/receipts/ledger/' + row.originalDigest + '.receipt.json',
      );
    }
    console.log(
      'Public Pages bytes and both signed-out deep links verified at',
      deploy.commit,
      url,
    );
  } finally {
    await browser.close();
  }
}
if (isEntry(import.meta)) await runVerification(verifyPages);
