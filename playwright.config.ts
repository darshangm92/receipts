import { defineConfig } from '@playwright/test';
export default defineConfig({
  testMatch: [
    '**/apps/dashboard/e2e/*.spec.ts',
    '**/fixtures/mini-cpq/e2e/*.spec.ts',
  ],
  workers: 2,
  reporter: [
    ['list'],
    ['json', { outputFile: '.receipts/playwright.json' }],
    ['html', { open: 'never', outputFolder: '.receipts/playwright-report' }],
  ],
  outputDir: '.receipts/test-results',
  use: {
    baseURL: 'http://127.0.0.1:4173/receipts/',
    browserName: 'chromium',
    reducedMotion: 'reduce',
    viewport: { width: 1280, height: 900 },
  },
  webServer: {
    command:
      'vite preview --config apps/dashboard/vite.config.ts --mode preview',
    url: 'http://127.0.0.1:4173/receipts/',
    reuseExistingServer: false,
  },
});
