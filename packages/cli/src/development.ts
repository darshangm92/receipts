import { mkdirSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { isEntry } from '../../../scripts/entry.ts';
import { allocate } from '../../../scripts/scratch.ts';
import { verifyFreeze } from '../../../scripts/check-labels.ts';
import { simulate } from '../../../eval/golden-prs/premises.ts';
import { score, type Trace } from '../../../eval/golden-prs/metrics.ts';
import { evaluate } from '../../core/src/evaluate.ts';
import { replay } from '../../core/src/evidence/replay.ts';
import { advisory } from '../../core/src/render/advisory.ts';

async function development(signal: AbortSignal) {
  verifyFreeze();
  const { default: cases } = await import(
    '../../../eval/golden-prs/cases/development.json',
    { with: { type: 'json' } }
  );
  const traces: Trace[] = [];
  const output = allocate('reports');
  for (const row of cases) {
    if (signal.aborted) throw new Error('CANCELLED');
    const id = row.id;
    if (!/^[a-z][a-z-]{0,39}$/.test(id)) throw new Error('INVALID_SCENARIO');
    const live = id === 'boundary' || id === 'already-green';
    const receipt = live
      ? await evaluate({ version: 1, scenario: id }, { signal })
      : simulate(row);
    const text = JSON.stringify(receipt, null, 2) + '\n';
    const { input, source, assessment } = replay(text);
    if (
      input.declarations.claims.length !== row.claims.length ||
      input.declarations.claims.some(
        (c, i) =>
          c.excerpt !== row.claims[i]?.text ||
          c.id !== row.claims[i]?.id ||
          c.type !== row.claims[i]?.type,
      ) ||
      JSON.stringify(input.tests.map((t) => t.id)) !==
        JSON.stringify(row.caseRefs)
    )
      throw new Error('DECLARATION_DRIFT');
    traces.push({ id, source, assessment });
    mkdirSync(join(output.root, id));
    writeFileSync(join(output.root, id, 'receipt.json'), text, { flag: 'wx' });
    if (row.claims.length > 1) console.log(advisory(assessment, source));
  }
  // Scoring is downstream of all predictions.
  const { default: labels } = await import(
    '../../../eval/golden-prs/labels/development.json',
    { with: { type: 'json' } }
  );
  const metrics = score(traces, labels);
  const report =
    JSON.stringify({ version: 1, metrics, traces }, null, 2) + '\n';
  writeFileSync(join(output.root, 'development.json'), report, { flag: 'wx' });
  console.log(
    JSON.stringify(metrics, null, 2),
    '\nReports in',
    relative('.', output.root),
  );
  if (metrics.mismatches.length || metrics.unexpected.length)
    process.exitCode = 1;
}

if (isEntry(import.meta)) {
  const controller = new AbortController();
  const cancel = () => controller.abort();
  process.once('SIGINT', cancel);
  process.once('SIGTERM', cancel);
  try {
    await development(controller.signal);
  } finally {
    process.off('SIGINT', cancel);
    process.off('SIGTERM', cancel);
  }
}
