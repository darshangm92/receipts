import { extractionReference } from './extraction-reference.ts';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { URL } from 'node:url';
import process from 'node:process';
import { allocate } from './scratch.ts';

const replayArgs = [
  '--replay',
  'evidence/p5/source.json',
  'evidence/p5/recording.json',
  'evidence/p3/boundary/receipt.json',
];
const archive = extractionReference();
const compiled = 'dist/packages/cli/src/extraction.js';

function check(label, command, args, entry, mode, probe = false) {
  const scratch = allocate('probes');
  try {
    const cache = join(scratch.root, 'cache');
    mkdirSync(cache);
    const log = join(scratch.root, 'network.jsonl');
    const env = {
      ...Object.fromEntries(
        Object.entries(process.env).filter(
          ([key]) =>
            ![
              'npm_config_update_notifier',
              'npm_config_cache',
              'npm_config_offline',
              'receipts_network_log',
              'node_options',
            ].includes(key.toLowerCase()),
        ),
      ),
      npm_config_cache: cache,
      npm_config_offline: 'true',
      RECEIPTS_NETWORK_LOG: log,
      NODE_OPTIONS:
        '--import=' +
        new URL('./extraction-network-guard.mjs', import.meta.url).href,
    };
    const npm = command === 'npm';
    const win = npm && process.platform === 'win32';
    const result = spawnSync(
      win ? 'cmd.exe' : command,
      win ? ['/d', '/c', 'npm.cmd', ...args] : args,
      { env, encoding: 'utf8', timeout: 120000, windowsHide: true },
    );
    const events = readFileSync(log, 'utf8')
      .trim()
      .split('\n')
      .map((line) => JSON.parse(line));
    const active = events.filter((e) => e.event === 'active');
    const blocked = events
      .filter((e) => e.event !== 'active')
      .map((e) => e.entry + '/' + e.event);
    process.stdout.write(
      label +
        ' ' +
        JSON.stringify({
          exit: result.status,
          active: active.map((e) => e.entry),
          blocked,
        }) +
        '\n',
    );
    assert.equal(
      result.status,
      0,
      result.error?.message ?? result.stderr.slice(-500),
    );
    assert.ok(
      active.some((e) => entry.test(e.entry)),
      'missing guarded entry',
    );
    if (npm)
      assert.ok(
        active.some((e) => e.entry === 'npm-cli.js'),
        'missing guarded npm',
      );
    if (probe) {
      assert.deepEqual(
        events.filter((e) => e.event !== 'active').map((e) => e.event),
        ['fetch', 'tcp', 'tls', 'udp-connect', 'udp-send', 'udp-sendto'],
      );
      return;
    }
    assert.deepEqual(blocked, []);
    if (mode) {
      const report = JSON.parse(
        result.stdout.slice(result.stdout.indexOf('{')),
      );
      const expected = globalThis.structuredClone(archive);
      expected.extraction.mode = mode;
      expected.assessment.extraction.mode = mode;
      expected.markdown = expected.markdown.replace(
        '# Extraction · mock ·',
        '# Extraction · ' + mode + ' ·',
      );
      assert.deepEqual(report, expected);
    } else {
      process.stdout.write(
        result.stdout
          .split('\n')
          .filter((l) => /Tests\s+\d+ passed/.test(l))
          .join('\n') + '\n',
      );
    }
  } finally {
    scratch.cleanup();
  }
}
const probe = `
import assert from 'node:assert/strict';
import net from 'node:net'; import tls from 'node:tls'; import dgram from 'node:dgram';
const udp=dgram.createSocket('udp4');
for(const call of [()=>fetch('http://127.0.0.1:1'),()=>net.connect(1,'127.0.0.1'),
()=>tls.connect(1,'127.0.0.1'),()=>udp.connect(1,'127.0.0.1'),
()=>udp.send('x',1,'127.0.0.1'),()=>udp.sendto(Buffer.from('x'),0,1,1,'127.0.0.1')])
  assert.throws(call,/NETWORK_BLOCKED/);
udp.close();`;
check(
  'guard controls',
  process.execPath,
  ['--input-type=module', '-e', probe],
  /^probe$/,
  null,
  true,
);
check(
  'mock',
  'npm',
  ['run', 'eval:extraction:mock'],
  /^extraction\.ts$/,
  'mock',
);
check(
  'extraction tests',
  'npm',
  ['run', 'test:extraction'],
  /^vitest(?:\.mjs)?$/,
  null,
);
check(
  'replay',
  'npm',
  ['run', 'eval:extraction:mock', '--', ...replayArgs],
  /^extraction\.ts$/,
  'replay',
);
check(
  'compiled mock',
  process.execPath,
  [compiled],
  /^extraction\.js$/,
  'mock',
);
check(
  'compiled replay',
  process.execPath,
  [compiled, ...replayArgs],
  /^extraction\.js$/,
  'replay',
);
