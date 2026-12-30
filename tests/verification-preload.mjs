import { syntheticPromotion } from './synthetic-promotion.mjs';
// Isolated Node preload. Replace all subprocesses except the hosted entry
// and a local failing child. No network, real Git operations or demo runs.
import child from 'node:child_process';
import fs from 'node:fs';
import process from 'node:process';
import { Buffer } from 'node:buffer';
import { syncBuiltinESMExports } from 'node:module';

const { RECEIPTS_TEST_FAILURE: mode, RECEIPTS_TEST_PROOF: proof } = process.env;
const execute = child.execFileSync;
const read = fs.readFileSync;
const canary = 'SYNTHETIC_CANARY';
const sha = 'a'.repeat(40);
const fail = (options) =>
  execute(
    process.execPath,
    ['-e', "process.stderr.write('SYNTHETIC_CANARY');process.exit(1)"],
    options,
  );
const prefix = 'evidence/release/corrected-01/';
const promotion = syntheticPromotion();
const exists = fs.existsSync,
  stat = fs.lstatSync;
// The release probes exercise the hosted child before any deployment exists.
fs.existsSync = (path) => {
  if (path === prefix + 'pages.json') {
    if (mode === 'missing-pages') {
      fs.writeFileSync(proof, mode, { flag: 'wx' });
      return false;
    }
    return true;
  }
  return path === prefix + 'hosted.json' || exists(path);
};
fs.lstatSync = (path, ...args) =>
  stat(String(path).replace(prefix, 'evidence/release/'), ...args);
const revisions = {
  'packages/action/dist/action.mjs': 'd56f6f48c06f4d17dbaacd497d2ee2a4e9842311',
  'package-lock.json': '672e1b3c8edf70ae8a1471350f75abe8b8e0f4c5',
  '.github/workflows/receipts-evaluate.yml':
    '1213aaea0330cafc96d741c5b72eacbe397196e0',
  '.github/workflows/receipts-report.yml':
    '72be27fda2a1c79d02db15c96156fd57d3cf7e01',
};
fs.readFileSync = (path, ...args) => {
  if (path === prefix + 'hosted.json') return JSON.stringify(promotion);
  if (path === prefix + 'policy.json')
    return JSON.stringify(promotion.record.policy);
  if (String(path).startsWith(prefix))
    return read(path.replace(prefix, 'evidence/release/'), ...args);
  if (String(path).endsWith('receipts.bundle')) return Buffer.from('fixture');
  for (const scenario of ['boundary', 'already-green']) {
    if (
      String(path).replaceAll('\\', '/') ===
      '.receipts/reports/run-' + scenario.replace('-', '') + '/receipt.json'
    )
      return read('evidence/p3/' + scenario + '/receipt.json', ...args);
  }
  return read(path, ...args);
};
child.execFileSync = (exe, args, options) => {
  if (exe === 'git') {
    if (args[0] === 'rev-parse') return sha;
    if (args[0] === 'ls-tree')
      return 'packages/action/dist/action.mjs\npackages/action/action.yml';
    if (args[1] === 'list-heads') return sha + ' HEAD';
    return '';
  }
  if (exe === process.execPath) {
    if (args[0] === 'scripts/action-bundle.mjs') return '';
    if (args[0] === 'packages/cli/src/main.ts')
      return 'Artifacts in .receipts/reports/run-' + args[1].replace('-', '');
    if (args[0] === 'scripts/hosted.ts') {
      if (mode === 'child') {
        fs.writeFileSync(proof, mode, { flag: 'wx' });
        return fail(options);
      }
      const result = execute(
        exe,
        ['--import', import.meta.url, ...args],
        options,
      );
      throw new Error('HOSTED_UNEXPECTED_SUCCESS ' + result);
    }
  }
  if (exe === 'gh') {
    if (args.at(-1).endsWith('git/commits/' + sha))
      return Buffer.from(
        JSON.stringify({
          sha,
          parents: [{ sha: '9388ae1f5b3fd10c52dee810266c80b2dae57ef5' }],
        }),
      );
    for (const [path, id] of Object.entries(revisions)) {
      if (args.at(-1).endsWith('contents/' + path + '?ref=' + sha))
        return Buffer.from(JSON.stringify({ type: 'file', sha: id }));
    }
    if (args[0] === 'run' && mode !== 'log') return Buffer.alloc(0);
    if (
      (mode === 'log' && args[0] === 'run' && args.includes('--log')) ||
      (args[0] === 'api' && args.at(-1).endsWith('/attempts/1'))
    ) {
      fs.writeFileSync(proof, mode, { flag: 'wx' });
      if (mode === 'json') return Buffer.from(canary);
      if (mode === 'schema')
        return Buffer.from(JSON.stringify({ path: canary }));
      return fail(options);
    }
  }
  throw new Error('UNEXPECTED_COMMAND');
};
syncBuiltinESMExports();
