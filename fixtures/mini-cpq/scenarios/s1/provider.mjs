import { appendFileSync } from 'node:fs';
import v8 from '@vitest/coverage-v8';

// Capture the exact transform supplied to Vitest's V8 remapper, including
// unimported files. This hook is specific to the pinned provider version.
export default {
  ...v8,
  async getProvider() {
    const provider = await v8.getProvider();
    const remap = provider.remapCoverage.bind(provider);
    provider.remapCoverage = (url, offset, result, functions) => {
      appendFileSync(
        'maps.jsonl',
        JSON.stringify({ url, map: result.map, code: result.code }) + '\n',
      );
      return remap(url, offset, result, functions);
    };
    return provider;
  },
};
