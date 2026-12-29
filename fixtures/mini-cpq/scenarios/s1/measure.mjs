import harness from './vitest.config.mjs';
import { existsSync } from 'node:fs';

const include = [...harness.test.include];
if (existsSync('scenarios/wholesale.test.ts'))
  include.push('scenarios/wholesale.test.ts');
export default {
  ...harness,
  test: {
    ...harness.test,
    include,
    coverage: {
      enabled: true,
      provider: 'custom',
      customProviderModule: './provider.mjs',
      include: ['src/**/*.ts'],
      reporter: ['json'],
      reportsDirectory: 'metrics',
    },
  },
};
