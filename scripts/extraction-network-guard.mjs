// Test preload for trusted local npm commands. Every blocked call is recorded before it throws.
import { appendFileSync } from 'node:fs';
import { basename } from 'node:path';
import process from 'node:process';
import net from 'node:net';
import tls from 'node:tls';
import dgram from 'node:dgram';
import { syncBuiltinESMExports } from 'node:module';

const log = process.env.RECEIPTS_NETWORK_LOG;
if (!log) throw new Error('MISSING_GUARD_LOG');
const entry = basename(process.argv[1] ?? 'probe');
function record(event) {
  appendFileSync(
    log,
    JSON.stringify({ pid: process.pid, entry, event }) + '\n',
  );
}
function block(event) {
  return () => {
    record(event);
    throw new Error('NETWORK_BLOCKED');
  };
}
globalThis.fetch = block('fetch');
const connect = net.Socket.prototype.connect;
net.Socket.prototype.connect = function (...args) {
  const options = Array.isArray(args[0]) ? args[0][0] : args[0];
  const path = typeof options === 'string' ? options : options?.path;
  if (
    typeof path === 'string' &&
    /^\\\\[.?]\\pipe\\/i.test(path) &&
    (typeof options === 'string' ||
      (options.port === undefined && options.host === undefined))
  ) {
    return Reflect.apply(connect, this, args);
  }
  return block('tcp')();
};
tls.connect = block('tls');
dgram.Socket.prototype.connect = block('udp-connect');
dgram.Socket.prototype.send = block('udp-send');
dgram.Socket.prototype.sendto = block('udp-sendto');
syncBuiltinESMExports();
record('active');
