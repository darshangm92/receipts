import { test, expect } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.goto('./');
});
test('tier boundaries, minimum and integer currency', async ({ page }) => {
  const input = page.getByLabel('Quantity', { exact: true });
  for (const [units, total] of [
    ['9', '₹900'],
    ['10', '₹900'],
    ['11', '₹990'],
    ['1', '₹100'],
    ['123456', '₹1,11,11,040'],
  ] as const) {
    await input.fill(units);
    await expect(
      page.getByRole('status', { name: 'Quote total' }),
    ).toContainText(total);
  }
});
test('invalid input clears stale amounts and reset restores the evidence link', async ({
  page,
}) => {
  const input = page.getByLabel('Quantity', { exact: true });
  for (const bad of [
    '',
    '1.2',
    '0',
    '-1',
    'Infinity',
    'NaN',
    '1e2',
    '9007199254740992',
    '1000799917194',
  ]) {
    await input.fill(bad);
    await expect(input).toHaveAttribute('aria-invalid', 'true');
    await expect(input).toHaveAccessibleDescription(/whole number|too large/);
    await expect(
      page.getByRole('status', { name: 'Quote total' }),
    ).not.toContainText('₹');
    await expect(page.getByRole('link', { name: /Inspect/ })).toHaveCount(0);
  }
  await page.getByRole('button', { name: 'Reset' }).click();
  await expect(input).toHaveValue('10');
  await expect(
    page.getByRole('link', { name: 'Inspect local 10-unit claim' }),
  ).toBeVisible();
});
test('bundle requires both selections', async ({ page }) => {
  await page.getByRole('button', { name: 'Bundle' }).click();
  const parent = page.getByLabel('Parent product');
  const accessory = page.getByLabel('Accessory');
  const output = page.getByRole('status');
  await expect(output).toHaveText('Discount ₹0');
  await parent.check();
  await expect(output).toHaveText('Discount ₹0');
  await accessory.check();
  await expect(output).toHaveText('Discount ₹2');
  await parent.uncheck();
  await expect(output).toHaveText('Discount ₹0');
});
test('sequential and half-up examples', async ({ page }) => {
  await page.getByRole('button', { name: 'Combined' }).click();
  await expect(page.getByRole('status')).toHaveText('₹1,000 → ₹900 → ₹855');
  await expect(page.getByText(/incorrectly give ₹850/)).toBeVisible();
  await page.getByRole('button', { name: 'Rounding' }).click();
  await expect(page.getByRole('status')).toHaveText(
    '13.5 paise → 14 paise (₹0.14)',
  );
});
