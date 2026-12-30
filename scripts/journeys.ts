import { expect, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { digest } from '../packages/action/src/archive.ts';
import { record } from '../apps/dashboard/src/ledger.ts';
import { correctedRoot } from './corrected.ts';

export async function journey(
  page: Page,
  url: string,
  width: number,
  capture = false,
) {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.name));
  page.on('console', (e) => {
    if (e.type() === 'error') errors.push('console');
  });
  page.on('requestfailed', () => errors.push('network'));
  page.on('response', (r) => {
    if (r.status() >= 400) errors.push(String(r.status()));
  });
  const main = page.getByRole('main');
  async function check(name: string) {
    await expect(main.getByRole('heading', { level: 1 })).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
    if (capture)
      await page.screenshot({
        path: '.receipts/public/' + width + '-' + name + '.png',
      });
  }
  await page.setViewportSize({ width, height: 960 });
  await page.goto(url);
  await expect(
    page.getByRole('heading', { name: 'Quote calculator' }),
  ).toBeVisible();
  await page.keyboard.press('Tab');
  const brand = page
    .getByRole('banner')
    .getByRole('link', { name: 'Receipts', exact: true });
  await expect(brand).toBeFocused();
  await expect(brand).toHaveCSS('outline-style', 'solid');
  await check('keyboard');
  for (const scenario of ['boundary', 'already-green']) {
    const row = record.parse(
      JSON.parse(
        readFileSync(correctedRoot + scenario + '/projection.json', 'utf8'),
      ),
    );
    const c = row.claims[0];
    if (row.source !== 'hosted' || !c) throw new Error('HOSTED_REQUIRED');
    const ten = scenario === 'boundary';
    const n = ten ? 10 : 11;
    const total = ten ? '₹900' : '₹990';
    await page.getByRole('button', { name: n + ' units' }).click();
    await expect(
      page.getByRole('status', { name: 'Quote total' }),
    ).toContainText(total);
    const link = page.getByRole('link', {
      name: 'Inspect hosted ' + n + '-unit claim',
    });
    await link.focus();
    await page.keyboard.press('Enter');
    const route = url + '#/receipts/' + row.id + '/' + c.id;
    await expect(page).toHaveURL(route);
    await expect(main.getByRole('heading', { name: c.excerpt })).toBeVisible();
    await expect(main).toBeFocused();
    await expect(main.locator('.badge')).toContainText(
      ten ? 'Proven' : 'Contradicted',
    );
    await expect(main).toContainText(
      ten
        ? 'PR #3 · Workflow attempt 2 · fix v1.0.0'
        : 'PR #4 · Workflow attempt 2 · detection v1.1.0',
    );
    await expect(main.getByRole('cell')).toHaveText(
      Array(2)
        .fill([ten ? '₹1,000Mismatch' : '₹990Pass', total + 'Pass'])
        .flat(),
    );
    await check(scenario);
    await page.goBack();
    await expect(link).toBeVisible();
    await expect(main).toBeFocused();
    await page.goForward();
    await expect(main.getByRole('table')).toBeVisible();
    await page.goto(url);
    await page.goto(route);
    await expect(
      main.getByText('Hosted workflow', { exact: true }),
    ).toBeVisible();
    await expect(main.getByText(c.caseId, { exact: true })).toBeVisible();
    await expect(main.getByRole('table')).toBeVisible();
    await expect(main.locator('.badge')).toContainText(c.verdict);
    await page.reload();
    await expect(
      main.getByText('Hosted workflow', { exact: true }),
    ).toBeVisible();
    await expect(main.getByText(c.caseId, { exact: true })).toBeVisible();
    await expect(main.getByRole('table')).toBeVisible();
    await expect(main.locator('.badge')).toContainText(c.verdict);
    const trace = main.getByText('Source and reproduction', { exact: true });
    await trace.focus();
    await page.keyboard.press('Enter');
    await expect(
      main.getByText(row.revisions.head, { exact: true }),
    ).toBeVisible();
    await expect(
      main.getByText(row.revisions.baseTip, { exact: true }),
    ).toHaveCount(2);
    await expect(
      main.getByText(c.rule + ' v' + c.ruleVersion + ' · ' + c.reason, {
        exact: true,
      }),
    ).toBeVisible();
    const repo = 'https://github.com/darshangm92/receipts';
    await expect(
      main.getByRole('link', { name: 'Test at PR head' }),
    ).toHaveAttribute(
      'href',
      repo +
        '/blob/' +
        row.revisions.head +
        '/fixtures/mini-cpq/' +
        c.location.replace(':', '#L'),
    );
    await expect(
      main.getByRole('link', { name: 'Workflow attempt' }),
    ).toHaveAttribute(
      'href',
      repo + '/actions/runs/' + row.run + '/attempts/2',
    );
    await expect(
      main.getByRole('link', { name: 'PR #' + row.pr + ' advisory' }),
    ).toHaveAttribute(
      'href',
      repo +
        '/pull/' +
        row.pr +
        '#issuecomment-' +
        (ten ? 8217377308 : 8217521036),
    );
    await expect(
      main.getByRole('link', { name: 'Actions artifact' }),
    ).toHaveAttribute(
      'href',
      repo +
        '/actions/runs/' +
        row.run +
        '/artifacts/' +
        (ten ? 18230844346 : 18230024558),
    );
    const dl = main.getByRole('link', { name: 'Download receipt JSON' });
    await expect(dl).toHaveAttribute(
      'href',
      '/receipts/ledger/' + row.originalDigest + '.receipt.json',
    );
    await trace.evaluate((e) => e.scrollIntoView());
    await check(scenario + '-trace');
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      dl.click(),
    ]);
    expect(digest(readFileSync(await download.path()))).toBe(
      row.originalDigest,
    );
    await main.getByRole('link', { name: 'Back to quote calculator' }).click();
    await expect(
      page.getByRole('heading', { name: 'Quote calculator' }),
    ).toBeVisible();
  }
  await page
    .getByRole('navigation')
    .getByRole('link', { name: 'Receipt history' })
    .click();
  await expect(main.getByRole('status')).toContainText('Matching claims · 6');
  await check('history');
  for (const path of ['coverage-gap', 'surviving-mutant']) {
    await page.goto(url + '#/' + path);
    await page.reload();
    await expect(main).toContainText('Local pilot');
    const toggle = main.getByRole('checkbox');
    for (const broad of [false, true]) {
      if (broad) {
        await toggle.focus();
        await page.keyboard.press('Space');
        await expect(toggle).toBeChecked();
      }
      if (path === 'coverage-gap') {
        await expect(main).toContainText('50% · 2/4');
        await expect(main).toContainText('100% · 4/4');
        await expect(main).toContainText('0 unknown · 5 excluded · 1 removed');
        await expect(main).toContainText(
          'Mapped branch arms exercised ' + (broad ? '4/6' : '2/6'),
        );
      } else {
        await expect(main).toContainText(
          broad
            ? /score 6\/12 .*completion 12\/12/
            : /score 5\/8 · completion 8\/12/,
        );
        await expect(main).toContainText(
          broad
            ? 'killed 6 · survived 6 · no coverage 0'
            : 'killed 5 · survived 3 · no coverage 4',
        );
        await expect(main).toContainText('unevaluated 0');
      }
      await check(path + (broad ? '-comparison' : ''));
    }
  }
  expect(errors).toEqual([]);
}
