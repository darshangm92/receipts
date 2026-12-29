import { test, expect } from '@playwright/test';

test('inspect selected changed lines and compare without changing the verdict', async ({
  page,
}) => {
  await page.goto('./#/receipts');
  await page.getByRole('link', { name: /coverage gap demo/ }).click();
  await expect(page.getByText('Proven', { exact: true })).toBeVisible();
  await expect(page.getByText('boundary/ten', { exact: true })).toBeVisible();
  await expect(page.getByText('50% · 2/4')).toBeVisible();
  await expect(page.getByText('100% · 4/4')).toBeVisible();
  await expect(page.getByText('L3 · Missed')).toBeVisible();
  await expect(page.getByText('L9 · Missed')).toBeVisible();
  await expect(page.getByText(/unitPrice = 8500/)).toBeVisible();
  await expect(
    page.getByText(/Mapped branch arms exercised 2\/6/),
  ).toBeVisible();
  const control = page.getByRole('checkbox', { name: /broader control/ });
  await expect(page.getByRole('main')).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(
    page.getByRole('main').getByRole('link', { name: 'Receipt history' }),
  ).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(control).toBeFocused();
  await expect(control).toHaveCSS('outline-style', 'solid');
  await page.keyboard.press('Space');
  await expect(page.getByText('L9 · Exercised')).toBeVisible();
  await expect(page.getByText('L3 · Exercised')).toBeVisible();
  await expect(page.getByText('Proven', { exact: true })).toBeVisible();
  await expect(
    page.getByText(/Mapped branch arms exercised 4\/6/),
  ).toBeVisible();
  await expect(
    page.getByRole('heading', { name: /Broader control · 0 missed/ }),
  ).toHaveAttribute('aria-live', 'polite');
  await page.reload();
  await expect(control).not.toBeChecked();
  await page.getByText('Mapping and reproduction').click();
  await expect(page.getByText(/source map v3/)).toBeVisible();
  await expect(page.getByText(/Mutation not run/)).toBeVisible();
  await expect(page.getByText('npm run demo -- coverage-gap')).toBeVisible();
  await expect(page.getByText(/direct-regression v1.0.0/)).toBeVisible();
});
