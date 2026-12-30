import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import console from 'node:console';
import process from 'node:process';
import { allocate } from './scratch.ts';
import { assertSupportedNode } from './check-node.ts';
import { parseReceipt } from '../packages/core/src/contracts/receipt.ts';
import {
  childFailure,
  runVerification,
  sanitizedError,
} from './verification.ts';

function child(exe, args, timeout) {
  try {
    return execFileSync(exe, args, {
      encoding: 'utf8',
      timeout,
      windowsHide: true,
      stdio: 'pipe',
    });
  } catch (error) {
    const kind = childFailure(error);
    if (kind !== 'UNAVAILABLE') throw sanitizedError('RELEASE_' + kind);
    // Only the hosted entry emits a single code. The command boundary
    // independently allowlists it before printing anything.
    if (
      args[0] === 'scripts/hosted.ts' &&
      typeof error.stderr === 'string' &&
      /^[A-Z_]{1,48}\r?\n$/.test(error.stderr)
    )
      throw sanitizedError(error.stderr.trim());
    throw sanitizedError('RELEASE_CHILD_FAILED');
  }
}

const git = (...args) => child('git', args).trim();
const node = (...args) => child(process.execPath, args, 180000);
const sha256 = (file) =>
  createHash('sha256').update(readFileSync(file)).digest('hex');
await runVerification(() => {
  const args = process.argv.slice(2);
  assert.ok(
    !args.length || (args.length === 1 && args[0] === '--local'),
    'usage: npm run verify:release [-- --local]',
  );
  assertSupportedNode(process.versions.node);
  assert.match(process.env.npm_config_user_agent ?? '', /^npm\/11\./);
  if (git('status', '--porcelain')) throw new Error('RELEASE_DIRTY');
  const candidate = git('rev-parse', 'HEAD');
  const historical = '030f49e7bfd39528cad0958f845a72dc584b1bfe';
  git('merge-base', '--is-ancestor', historical, candidate);
  git(
    'diff',
    '--exit-code',
    historical,
    candidate,
    '--',
    'evidence/evaluation/freeze.json',
    'evidence/evaluation/corrective/freeze.json',
    'evidence/evaluation/history',
    'evidence/evaluation/corrective/history',
  );
  const files = git('ls-tree', '-r', '--name-only', candidate).split('\n');
  assert.ok(files.includes('packages/action/dist/action.mjs'));
  assert.ok(files.includes('packages/action/action.yml'));
  assert.ok(
    !files.some((f) =>
      /(^|\/)(?:\.receipts|node_modules|\.env(?:\..*)?|id_rsa)(?:\/|$)|\.(?:pem|key)$/i.test(
        f,
      ),
    ),
    'Unexpected package member',
  );
  assert.match(
    readFileSync('packages/action/action.yml', 'utf8'),
    /using: node24\s+main: dist\/action\.mjs/,
  );
  assert.equal(
    sha256('packages/action/ZOD-LICENSE.txt'),
    sha256('node_modules/zod/LICENSE'),
  );
  node('scripts/action-bundle.mjs', '--check');
  for (const [scenario, expected] of [
    ['boundary', 'Proven'],
    ['already-green', 'Contradicted'],
  ]) {
    const output = node('packages/cli/src/main.ts', scenario);
    const path =
      /^Artifacts in (\.receipts[\\/]reports[\\/]run-[A-Za-z0-9]+)\s*$/m.exec(
        output,
      )?.[1];
    assert.ok(path, 'CLI receipt missing');
    const receipt = parseReceipt(
      readFileSync(join(path, 'receipt.json'), 'utf8'),
    );
    assert.equal(receipt.reproduce.scenario, scenario);
    assert.equal(receipt.decisions[0].verdict, expected);
    console.log(
      scenario,
      expected,
      receipt.observations.length,
      'observations',
    );
  }
  const folder = allocate('reports').root;
  const bundle = join(folder, 'receipts.bundle');
  git('bundle', 'create', bundle, 'HEAD');
  git('bundle', 'verify', bundle);
  assert.equal(git('bundle', 'list-heads', bundle), candidate + ' HEAD');
  const checksum = sha256(bundle);
  writeFileSync(join(folder, 'SHA256SUMS'), checksum + '  receipts.bundle\n', {
    flag: 'wx',
  });
  assert.equal(
    readFileSync(join(folder, 'SHA256SUMS'), 'utf8'),
    sha256(bundle) + '  receipts.bundle\n',
  );
  console.log(
    'Candidate',
    candidate,
    'tracked files',
    files.length,
    'source bundle',
    bundle,
    'SHA-256',
    checksum,
  );
  if (!args.length) {
    assert.ok(
      existsSync('evidence/release/corrected-01/hosted.json') &&
        existsSync('evidence/release/corrected-01/pages.json') &&
        existsSync('evidence/release/corrected-01/assets.json'),
      'Reviewed hosted and deployment records required',
    );
    node('scripts/hosted.ts');
    // Rebuild in this checkout before comparing the signed-out Pages bytes.
    const npm = process.env.npm_execpath;
    assert.ok(npm);
    node(npm, 'run', 'verify:pages');
    console.log(
      'Release engineering checks passed. Organizer and owner decisions are recorded separately.',
    );
  } else console.log('Local release rehearsal complete.');
  if (git('status', '--porcelain')) throw new Error('RELEASE_DIRTY');
});
