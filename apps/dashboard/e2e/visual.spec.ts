import { test, expect, type Page } from '@playwright/test';
import axe from 'axe-core';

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
