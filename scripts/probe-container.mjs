import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, unlinkSync, rmdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve, join } from 'node:path';
import { randomUUID } from 'node:crypto';
import process from 'node:process';
import console from 'node:console';
import {
  containerArgs,
  requireIsolation,
} from '../packages/action/src/isolation.ts';

assert.equal(process.platform, 'linux');
const image = process.env.RECEIPTS_IMAGE;
const name = 'receipts-probe-' + randomUUID();
const dir = mkdtempSync(join(tmpdir(), 'receipts-host-'));
const marker = join(dir, 'host-only');
const env = {
  PATH: '/usr/bin:/bin',
  HOME: '/nonexistent',
  RECEIPTS_HOST_CANARY: 'benign',
};
function docker(args, input) {
  return spawnSync('/usr/bin/docker', args, {
    input,
    encoding: 'utf8',
    timeout: 30000,
    maxBuffer: 65536,
    env,
  });
}
try {
  writeFileSync(marker, 'benign', { flag: 'wx' });
  const info = docker(['info', '--format', '{{json .}}']);
  assert.equal(info.status, 0);
  requireIsolation(JSON.parse(info.stdout));
  const args = containerArgs(name, image, resolve('.'));
  assert.equal(args.pop(), '/opt/harness.mjs');
  const code = `
    import assert from 'node:assert/strict';
    import {existsSync,readFileSync} from 'node:fs';
    import {connect} from 'node:net';
    import {networkInterfaces} from 'node:os';
    assert.equal(process.getuid(),65534);
    assert.equal(process.env.RECEIPTS_HOST_CANARY,undefined);
    for(const key of ['GITHUB_TOKEN','INPUT_TOKEN','GH_TOKEN','ACTIONS_RUNTIME_TOKEN']) assert.equal(process.env[key],undefined);
    assert.equal(existsSync(process.argv[2]),false);
    assert.equal(existsSync('/var/run/docker.sock'),false);
    assert.equal(existsSync('/opt/harness.mjs'),true);
    assert.deepEqual(Object.keys(networkInterfaces()),['lo']);
    const socket=connect(443,'192.0.2.1');
    await new Promise((resolve,reject)=>{
      socket.once('connect',()=>reject(Error('UNEXPECTED_CONNECTION')));
      socket.once('error',e=>e.code==='ENETUNREACH'?resolve():reject(e));
      socket.setTimeout(5000,()=>socket.destroy(Error('UNMEASURED_NETWORK')));
    });
    const read=p=>readFileSync('/sys/fs/cgroup/'+p,'utf8').trim();
    assert.equal(read('memory.max'),'2147483648');
    assert.equal(read('memory.swap.max'),'0');
    assert.equal(read('pids.max'),'128');
    const [quota,period]=read('cpu.max').split(' ').map(Number);
    assert.ok(quota>0 && quota===period);
    const status=readFileSync('/proc/self/status','utf8');
    assert.match(status,/^NoNewPrivs:\\s+1$/m);
    assert.match(status,/^CapEff:\\s+0+$/m);
    assert.match(status,/^Seccomp:\\s+2$/m);
    const mounts=readFileSync('/proc/mounts','utf8').split('\\n').map(l=>l.split(' '));
    for(const path of ['/','/opt/harness.mjs','/opt/node_modules']) assert.ok(mounts.find(l=>l[1]===path)?.[3].split(',').includes('ro'));
    console.log('P9 isolation PASS uid=65534 network=ENETUNREACH host-marker=absent credentials=absent memory=2GiB swap=0 pids=128 cpus=1 seccomp=2 capabilities=0 mounts=ro');
  `;
  const run = docker([...args, '--input-type=module', '-', marker], code);
  assert.equal(run.status, 0, run.stderr.slice(-1200));
  console.log(run.stdout.trim());
} finally {
  unlinkSync(marker);
  rmdirSync(dir);
  const cleanup = docker(['rm', '--force', name]);
  assert.ok(
    cleanup.status === 0 ||
      cleanup.stderr.trim() ===
        'Error response from daemon: No such container: ' + name,
  );
}
