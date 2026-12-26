import { realpathSync } from 'node:fs';
import { isEntry } from '../../../scripts/entry.ts';
import {
  extract,
  recorded,
  type Provider,
  type ExtractionOptions,
} from '../../core/src/claims/extraction.ts';
import { assessClaims } from '../../core/src/contracts/assessment.ts';
import { replay } from '../../core/src/evidence/replay.ts';
import { regular } from '../../core/src/git/files.ts';
import { advisory } from '../../core/src/render/advisory.ts';

function read(path: string, name: string) {
  if (
    !(path.startsWith('evidence/') || path.startsWith('.receipts/reports/')) ||
    !path.endsWith('/' + name + '.json')
  )
    throw new Error('INVALID_PATH');
  return new TextDecoder('utf-8', { fatal: true }).decode(
    regular(realpathSync.native('.'), path),
  );
}

export async function evaluateExtraction(
  source: unknown,
  provider: Provider,
  receipt: string,
  options?: ExtractionOptions,
) {
  const evidence = replay(receipt);
  const tests = evidence.input.tests;
  const { declarations, extraction } = await extract(
    source,
    tests.map((t) => t.id),
    provider,
    options,
  );
  const provenance = 'replay of ' + evidence.source;
  const assessment = declarations
    ? assessClaims({ version: 1, tests, declarations })
    : null;
  const result = assessment
    ? {
        ...assessment,
        extraction: { mode: extraction.mode, complete: extraction.complete },
      }
    : null;
  const markdown = [
    '# Extraction · ' + extraction.mode + ' · ' + extraction.status,
    ...extraction.errors,
    ...(extraction.status === 'partial'
      ? [
          'Review the original context before attributing these literal examples to the author. Unmapped text may quote or negate them.',
        ]
      : []),
    assessment ? advisory(assessment, provenance) : 'Assessment unavailable.',
  ].join('\n');
  return {
    version: 1,
    provenance,
    extraction,
    claims: declarations?.claims ?? [],
    assessment: result,
    markdown,
  };
}

async function run(args: string[]) {
  const mock = args.length === 0;
  if (!mock && (args.length !== 4 || args[0] !== '--replay'))
    throw new Error('INVALID_ARGUMENT');
  const [sourceFile, recordFile, receiptFile] = mock
    ? [
        'evidence/p5/source.json',
        'evidence/p5/recording.json',
        'evidence/p3/boundary/receipt.json',
      ]
    : args.slice(1);
  if (!sourceFile || !recordFile || !receiptFile)
    throw new Error('INVALID_ARGUMENT');
  const source: unknown = JSON.parse(read(sourceFile, 'source'));
  const record: unknown = JSON.parse(read(recordFile, 'recording'));
  const report = await evaluateExtraction(
    source,
    recorded(mock ? 'mock' : 'replay', record),
    read(receiptFile, 'receipt'),
  );
  if (
    mock &&
    (report.extraction.status !== 'completed' ||
      report.assessment?.decisions.length !== 2 ||
      !report.assessment.decisions.every(
        (d) => d.verdict === 'Proven' && d.links[0] === 'boundary/ten',
      ))
  )
    throw new Error('MOCK_DRIFT');
  console.log(JSON.stringify(report, null, 2));
  if (!report.assessment) process.exitCode = 1;
}

if (isEntry(import.meta)) {
  try {
    await run(process.argv.slice(2));
  } catch {
    console.error('Extraction unavailable (INVALID_INPUT).');
    process.exitCode = 1;
  }
}
