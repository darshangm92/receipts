import { readdirSync, readFileSync } from 'node:fs';
import { getFileInfo } from 'prettier';
import { expect, it } from 'vitest';
import { z } from 'zod';

it('formats the coverage adapter while ignoring outputs and reviewed data', async () => {
  const { scripts } = z
    .object({
      scripts: z.record(z.string(), z.string()),
    })
    .parse(JSON.parse(readFileSync('package.json', 'utf8')));
  const ignorePath = '.prettierignore';
  for (const [name, flag] of [
    ['format:check', '--check'],
    ['format', '--write'],
  ] as const)
    expect(scripts[name]).toBe(
      `prettier --ignore-path ${ignorePath} ${flag} .`,
    );
  const dir = 'packages/core/src/evidence/coverage/';
  const sources = readdirSync(dir).filter((f) => f.endsWith('.ts'));
  expect(sources).toContain('contract.ts');
  for (const source of sources)
    expect(
      await getFileInfo(dir + source, { ignorePath }),
      source,
    ).toMatchObject({ ignored: false, inferredParser: 'typescript' });
  for (const path of [
    'coverage/coverage-final.json',
    'packages/core/coverage/index.html',
    'packages/core/dist/index.js',
    'node_modules/example/index.js',
    '.receipts/probe.ts',
    'evidence/evaluation/history/run-0001/start.json',
    'evidence/s1/receipt.json',
    'eval/golden-prs/holdout/example.json',
    'INDEPENDENT_REVIEW.md',
    'docs/S1/review.md',
  ])
    expect((await getFileInfo(path, { ignorePath })).ignored, path).toBe(true);
});
