import { spawnSync } from 'node:child_process';
import { it, expect } from 'vitest';

it('loads the compiled core and revalidates an archived receipt', () => {
  const script =
    "import {readFileSync} from 'node:fs'; import {parseReceipt} from './dist/packages/core/src/contracts/receipt.js'; console.log(parseReceipt(readFileSync('evidence/p3/boundary/receipt.json','utf8')).decisions[0].verdict)";
  const child = spawnSync(
    process.execPath,
    ['--input-type=module', '-e', script],
    { timeout: 5000, encoding: 'utf8' },
  );
  expect(child.status).toBe(0);
  expect(child.stdout.trim()).toBe('Proven');
  expect(child.stderr).toBe('');
});
