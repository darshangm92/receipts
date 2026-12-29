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
  await control.focus();
  await page.keyboard.press('Space');
  await expect(page.getByText('L9 · Exercised')).toBeVisible();
  await expect(page.getByText('L3 · Exercised')).toBeVisible();
  await expect(page.getByText('Proven', { exact: true })).toBeVisible();
  await page.reload();
  await expect(control).not.toBeChecked();
  await page.getByText('Mapping and reproduction').click();
  await expect(page.getByText(/source map v3/)).toBeVisible();
  await expect(page.getByText(/Mutation not run/)).toBeVisible();
});
