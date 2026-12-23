import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: [
      'tests/**/*.test.ts',
      'fixtures/mini-cpq/tests/**/*.test.ts',
      'packages/*/**/*.test.ts',
    ],
    environment: 'node',
    testTimeout: 10000,
  },
});
