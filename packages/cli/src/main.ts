import { writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { z } from 'zod';
import { allocate } from '../../../scripts/scratch.ts';
import { isEntry } from '../../../scripts/entry.ts';
import { Scenario } from '../../core/src/contracts/records.ts';
import { parseReceipt } from '../../core/src/contracts/receipt.ts';
import { evaluate } from '../../core/src/evaluate.ts';
import { markdown } from '../../core/src/render/markdown.ts';

if (isEntry(import.meta)) {
  const abort = new AbortController();
  const cancel = () => abort.abort();
  process.once('SIGINT', cancel);
  process.once('SIGTERM', cancel);
  try {
    const [scenario] = z.tuple([Scenario]).parse(process.argv.slice(2));
    const receipt = await evaluate(
      { version: 1, scenario },
      { signal: abort.signal },
    );
    const json = JSON.stringify(receipt, null, 2) + '\n';
    const report = markdown(parseReceipt(json));
    const output = allocate('reports');
    try {
      writeFileSync(join(output.root, 'receipt.json'), json, { flag: 'wx' });
      writeFileSync(join(output.root, 'receipt.md'), report, { flag: 'wx' });
      console.log(report + '\nArtifacts in ' + relative('.', output.root));
    } catch (error) {
      output.cleanup();
      throw error;
    }
  } catch (error) {
    const code =
      error instanceof Error && /^[A-Z_]{3,50}$/.test(error.message)
        ? error.message
        : 'INVALID_INPUT_OR_EXECUTION';
    console.error('Receipt unavailable (' + code + ').');
    process.exitCode = 1;
  } finally {
    process.off('SIGINT', cancel);
    process.off('SIGTERM', cancel);
  }
}
