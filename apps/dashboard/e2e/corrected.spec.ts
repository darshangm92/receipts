import { test, expect } from '@playwright/test';
import { journey } from '../../../scripts/journeys.ts';
import axe from 'axe-core';

for (const width of [320, 375, 768, 1280]) {
  test('corrected evidence at ' + width, async ({ page, baseURL }) => {
    if (!baseURL) throw new Error('PREVIEW_REQUIRED');
    await journey(page, baseURL, width);
    for (const id of ['boundary', 'already-green']) {
      await page.goto('./#/receipts/hosted-' + id + '/claim-1');
      await page.getByText('Source and reproduction').click();
      if (width === 768)
        await page.addStyleTag({ content: ':root{font-size:200%}' });
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(width);
      await page.addScriptTag({ content: axe.source });
      expect(
        await page.evaluate(async () =>
          (
            await axe.run(document, {
              runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa'],
            })
          ).violations.map((v) => v.id),
        ),
      ).toEqual([]);
    }
  });
}
