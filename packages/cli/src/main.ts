import { writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { allocate } from '../../../scripts/scratch.ts';
import { isEntry } from '../../../scripts/entry.ts';
import { parseReceipt } from '../../core/src/contracts/receipt.ts';
import {
  evaluate,
  coverageGap,
  survivingMutant,
} from '../../core/src/evaluate.ts';
import { operationalFailure } from '../../core/src/evidence/mutation/contract.ts';
import { markdown } from '../../core/src/render/markdown.ts';

if (isEntry(import.meta)) {
  const abort = new AbortController();
  const cancel = () => abort.abort();
  process.once('SIGINT', cancel);
  process.once('SIGTERM', cancel);
  try {
    if (process.argv.length !== 3) throw new Error('Invalid arguments');
    const scenario = process.argv[2];
    const receipt =
      scenario === 'surviving-mutant'
        ? await survivingMutant({ signal: abort.signal })
        : scenario === 'coverage-gap'
          ? await coverageGap({ signal: abort.signal })
          : await evaluate({ version: 1, scenario }, { signal: abort.signal });
    const json = JSON.stringify(receipt, null, 2) + '\n';
    const report = markdown(parseReceipt(json));
    const output = allocate('reports');
    try {
      writeFileSync(join(output.root, 'receipt.json'), json, { flag: 'wx' });
      writeFileSync(join(output.root, 'receipt.md'), report, { flag: 'wx' });
      console.log(report + '\nArtifacts in ' + relative('.', output.root));
      const coverage = receipt.optional.coverage;
      const m = receipt.optional.mutation;
      if (m !== 'not run' && operationalFailure(m)) process.exitCode = 1;
      if (
        coverage !== 'not run' &&
        [coverage.measurement, coverage.comparison.measurement].some(
          (m) => m.status === 'unavailable' || m.status === 'partial',
        )
      )
        process.exitCode = 1;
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
