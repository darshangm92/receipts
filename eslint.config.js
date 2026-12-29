import js from '@eslint/js';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  {
    ignores: [
      '**/dist/**',
      '**/coverage/**',
      '!packages/core/src/evidence/coverage/**',
      '**/.receipts/**',
    ],
  },
  js.configs.recommended,
  tseslint.configs.strict,
);
