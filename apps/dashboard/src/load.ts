import {
  index,
  record,
  reviewedIndex,
  type Receipt,
  type Entry,
} from './ledger.ts';

const problems = {
  missing: 'Receipt data is missing. Check the published ledger.',
  malformed: 'Invalid receipt data. The ledger could not be verified.',
  offline: 'You’re offline. Reconnect to load the ledger.',
  network: 'Network failure. Check your connection and try again.',
  version: 'Unsupported data version. Check for an updated dashboard.',
};
export class LoadError extends Error {
  constructor(readonly kind: keyof typeof problems) {
    super(problems[kind]);
  }
}

async function bytes(url: URL, signal: AbortSignal) {
  const response = await fetch(url, {
    signal,
    redirect: 'error',
    credentials: 'omit',
    cache: 'no-store',
  });
  if (response.status === 404) throw new LoadError('missing');
  if (!response.ok) throw new LoadError('network');
  const max = 65536;
  if (!response.body || Number(response.headers.get('content-length')) > max)
    throw new LoadError('malformed');
  const reader = response.body.getReader();
  const buffer = new Uint8Array(max);
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return buffer.slice(0, size);
    if (size + value.length > max) {
      await reader.cancel();
      throw new LoadError('malformed');
    }
    buffer.set(value, size);
    size += value.length;
  }
}
function json(data: Uint8Array) {
  let value: unknown;
  try {
    value = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(data));
  } catch {
    throw new LoadError('malformed');
  }
  if (
    value &&
    typeof value === 'object' &&
    'version' in value &&
    value.version !== 1
  )
    throw new LoadError('version');
  return value;
}
async function verify(data: Uint8Array<ArrayBuffer>, expected: string) {
  const digest = await crypto.subtle.digest('SHA-256', data);
  if (
    Array.from(new Uint8Array(digest), (n) =>
      n.toString(16).padStart(2, '0'),
    ).join('') !== expected
  )
    throw new LoadError('malformed');
}
async function readRecord(root: URL, entry: Entry, signal: AbortSignal) {
  const data = await bytes(new URL(entry.path, root), signal);
  const parsed = record.safeParse(json(data));
  if (
    !parsed.success ||
    parsed.data.id !== entry.id ||
    parsed.data.source !== entry.source
  )
    throw new LoadError('malformed');
  await verify(data, entry.digest);
  return parsed.data;
}

export async function load(root: URL, signal: AbortSignal): Promise<Receipt[]> {
  try {
    if (!navigator.onLine) throw new LoadError('offline');
    const data = await bytes(new URL('index.json', root), signal);
    const parsed = index.safeParse(json(data));
    if (!parsed.success) throw new LoadError('malformed');
    if (parsed.data.records.length) await verify(data, reviewedIndex);
    const records = await Promise.all(
      parsed.data.records.map((entry) => readRecord(root, entry, signal)),
    );
    return records.sort(
      (a, b) => Number(b.source === 'hosted') - Number(a.source === 'hosted'),
    );
  } catch (error) {
    if (error instanceof LoadError) throw error;
    throw new LoadError(navigator.onLine ? 'network' : 'offline');
  }
}
