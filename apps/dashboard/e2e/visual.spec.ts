import { test, expect, type Page } from '@playwright/test';
import axe from 'axe-core';
import { readFileSync } from 'node:fs';
import { parseReceipt } from '../../../packages/core/src/contracts/receipt.ts';
import {
  totals,
  type Measurement,
} from '../../../packages/core/src/evidence/coverage/contract.ts';

async function check(page: Page, name: string) {
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(page.viewportSize()?.width ?? 0);
  await page.screenshot({
    path: '.receipts/visual/' + name + '.png',
    fullPage: true,
  });
  await page.addScriptTag({ content: axe.source });
  const violations = await page.evaluate(async () =>
    (
      await axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa'] })
    ).violations.map((v) => [v.id, v.nodes.map((n) => n.target)]),
  );
  expect(violations).toEqual([]);
}

// Test-only substitutions in the preview response. Never modify built or reviewed bytes.
function degrade(
  m: Measurement,
  reason: 'timeout' | 'missing map' | 'branches unavailable',
) {
  for (const file of m.files) {
    if (reason === 'missing map' && file.path !== 'src/freight.ts') continue;
    file.mapping = reason;
    for (const line of file.lines) {
      line.branches = null;
      if (reason !== 'branches unavailable' && line.state !== 'excluded')
        line.state = 'unknown';
    }
  }
  Object.assign(m, totals(m.files));
}
const unavailable = 'unavailable · 4 unknown';
for (const [width, selected, broader, first, second] of [
  [
    320,
    'timeout',
    'branches unavailable',
    unavailable,
    'partial · 0 known misses · 0 unknown',
  ],
  [
    375,
    'missing map',
    'timeout',
    'partial · 1 known miss · 1 unknown',
    unavailable,
  ],
  [768, 'timeout', 'timeout', unavailable, unavailable],
  [
    1280,
    'branches unavailable',
    'missing map',
    'partial · 2 known misses · 0 unknown',
    'partial · 0 known misses · 1 unknown',
  ],
] as const) {
  test(`synthetic coverage loss at ${width}px`, async ({ page }) => {
    const raw = readFileSync('evidence/s1/receipt.json', 'utf8');
    const receipt = parseReceipt(raw);
    const c = receipt.optional.coverage;
    if (c === 'not run') throw new Error('MISSING_ARCHIVE');
    degrade(c.measurement, selected);
    degrade(c.comparison.measurement, broader);
    const sample = JSON.stringify(receipt);
    parseReceipt(sample);
    await page.route('**/assets/*.js', async (route) => {
      const response = await route.fetch();
      const script = await response.text();
      const literal = '`' + raw + '`';
      expect(script.includes(literal)).toBe(true);
      await route.fulfill({
        response,
        body: script.replace(literal, () => JSON.stringify(sample)),
      });
    });
    await page.setViewportSize({ width, height: 900 });
    await page.goto('./#/coverage-gap');
    const heading = page.locator('.diff-heading');
    await expect(heading).toHaveAttribute('aria-live', 'polite');
    await expect(heading).toHaveText('Selected test · ' + first);
    await page.locator('.origin').evaluate((el) => {
      el.textContent = 'Synthetic coverage loss';
    });
    const scores = page.locator('.comparison strong');
    await expect(scores).toHaveCount(2);
    for (const score of await scores.all()) {
      await expect(score).not.toContainText(/%|0\/0/);
      if ((await score.textContent()) === 'unavailable') {
        expect(
          await score.evaluate((el) => {
            const range = document.createRange();
            range.selectNodeContents(el);
            return range.getClientRects().length;
          }),
        ).toBe(1);
      }
    }
    // Direct loads start before the header. Hash navigation focuses main.
    for (const link of [
      page
        .getByRole('banner')
        .getByRole('link', { name: 'Receipts', exact: true }),
      page.getByRole('link', { name: 'Quote calculator' }),
      page
        .getByRole('navigation')
        .getByRole('link', { name: 'Receipt history' }),
      page.getByRole('main').getByRole('link', { name: 'Receipt history' }),
    ]) {
      await page.keyboard.press('Tab');
      await expect(link).toBeFocused();
    }
    await page.keyboard.press('Tab');
    const box = page.getByRole('checkbox');
    await expect(box).toBeFocused();
    await expect(box).toHaveCSS('outline-style', 'solid');
    for (const [state, text] of [
      ['broader', 'Broader control · ' + second],
      ['selected', 'Selected test · ' + first],
    ] as const) {
      await page.keyboard.press('Space');
      await expect(heading).toHaveText(text);
      await expect(page.getByText('Proven', { exact: true })).toBeVisible();
      await expect(
        page.getByText(/Mapped branch arms unavailable/),
      ).toBeVisible();
      await check(page, `synthetic-${width}-${state}`);
    }
  });
}

for (const [name, width, height] of [
  ['desktop', 1280, 900],
  ['tablet', 768, 1024],
  ['mobile', 375, 812],
  ['narrow', 320, 740],
] as const) {
  test(name + ' layout and automated accessibility', async ({ page }) => {
    const failures: string[] = [];
    page.on('pageerror', (e) => failures.push(e.message));
    page.on('console', (e) => {
      if (e.type() === 'error') failures.push(e.text());
    });
    page.on('requestfailed', (r) => failures.push(r.url()));
    await page.setViewportSize({ width, height });
    await page.goto('./');
    await expect(
      page.getByRole('link', { name: 'Inspect local 10-unit claim' }),
    ).toBeVisible();
    await check(page, name + '-quote');
    await page.getByRole('link', { name: 'Receipt history' }).click();
    await expect(
      page.getByRole('link', { name: 'boundary', exact: true }),
    ).toBeVisible();
    await check(page, name + '-history');
    await page.getByRole('link', { name: /inclusive ten-unit/ }).click();
    await expect(page.getByRole('table')).toBeVisible();
    await check(page, name + '-proven');
    await page.getByText('Source and reproduction').click();
    await expect(page.getByText('npm run demo -- boundary')).toBeVisible();
    await check(page, name + '-trace');
    await page.goto('./#/receipts/already-green/already-green-1');
    await expect(
      page.getByText('Contradicted', { exact: false }),
    ).toBeVisible();
    await check(page, name + '-contradicted');
    await page.goto('./#/coverage-gap');
    await expect(page.getByText('L9 · Missed')).toBeVisible();
    await check(page, name + '-coverage');
    await page.getByText('Mapping and reproduction').click();
    await expect(page.getByText('npm run demo -- coverage-gap')).toBeVisible();
    const code = page.locator('.diff-line code');
    expect(
      await code.evaluateAll((nodes) =>
        nodes.every((n) => n.scrollWidth <= n.clientWidth),
      ),
    ).toBe(true);
    await check(page, name + '-expanded');
    expect(failures).toEqual([]);
  });
}

test('keyboard-only evidence journey and visible focus', async ({ page }) => {
  await page.goto('./');
  await expect(
    page.getByRole('link', { name: 'Inspect local 10-unit claim' }),
  ).toBeVisible();
  const keyboard = page.keyboard;
  for (let i = 0; i < 8; i++) await keyboard.press('Tab');
  const input = page.getByLabel('Quantity', { exact: true });
  await expect(input).toBeFocused();
  await keyboard.press('ControlOrMeta+a');
  await keyboard.type('11');
  for (let i = 0; i < 5; i++) await keyboard.press('Tab');
  const link = page.getByRole('link', { name: 'Inspect hosted 11-unit claim' });
  await expect(link).toBeFocused();
  await expect(link).toHaveCSS('outline-style', 'solid');
  await check(page, 'keyboard-focus');
  await keyboard.press('Enter');
  await expect(page.getByRole('main')).toBeFocused();
  await expect(page.getByText(/cannot detect the old defect/)).toBeVisible();
  for (let i = 0; i < 3; i++) await keyboard.press('Tab');
  await expect(page.getByText('Source and reproduction')).toBeFocused();
  await keyboard.press('Enter');
  await expect(page.getByText('Download receipt JSON')).toBeVisible();
});

test('unknown receipt recovery', async ({ page }) => {
  await page.goto('./#/receipts/unknown');
  await expect(
    page.getByRole('heading', { name: 'Receipt not found' }),
  ).toBeVisible();
  await check(page, 'missing');
  await page.getByRole('link', { name: 'Browse receipt history' }).click();
  await expect(
    page.getByRole('heading', { name: 'Receipt history' }),
  ).toBeVisible();
});
test('200% text enlargement and long evidence references', async ({ page }) => {
  await page.setViewportSize({ width: 640, height: 900 });
  await page.goto('./');
  await page.addStyleTag({ content: ':root { font-size: 200%; }' });
  await expect(page.locator('html')).toHaveCSS('font-size', '32px');
  await expect(
    page.getByRole('link', { name: 'Inspect local 10-unit claim' }),
  ).toBeVisible();
  await check(page, 'enlarged-quote');
  await page.getByRole('link', { name: 'Inspect local 10-unit claim' }).click();
  await page.getByText('Source and reproduction').click();
  await check(page, 'enlarged-trace');
});
