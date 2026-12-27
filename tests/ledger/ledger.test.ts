import { readFileSync } from 'node:fs';
import { describe, it, expect, vi, afterEach } from 'vitest';
import {
  index,
  record,
  filter,
  matches,
} from '../../apps/dashboard/src/ledger.ts';
import { load } from '../../apps/dashboard/src/load.ts';
import { projection, verifyLedger } from '../../scripts/public-ledger.ts';
import { digest, inputs } from '../../packages/core/src/git/files.ts';

const folder = 'apps/dashboard/public/ledger/';
const read = (path: string) => readFileSync(folder + path, 'utf8');
const manifest = index.parse(JSON.parse(read('index.json')));
const records = manifest.records.map((e) =>
  record.parse(JSON.parse(read(e.path))),
);
const [first] = manifest.records;
const [local] = records;
if (!first || !local) throw new Error('EMPTY_LEDGER');
const [claim] = local.claims;
if (!claim) throw new Error('EMPTY_CLAIMS');
const root = new URL('https://example.invalid/receipts/ledger/');
const request = () => load(root, new AbortController().signal);
function serve(override: Record<string, string | Response> = {}) {
  const mock = vi.fn((url: URL) => {
    const path = url.pathname.slice(root.pathname.length);
    const response = override[path] ?? read(path);
    return Promise.resolve(
      typeof response === 'string' ? new Response(response) : response,
    );
  });
  vi.stubGlobal('fetch', mock);
  vi.stubGlobal('navigator', { onLine: true });
  return mock;
}
afterEach(() => vi.unstubAllGlobals());

describe('reviewed publication', () => {
  it('replays and compares every public byte, including selected test sources', () => {
    verifyLedger();
    expect(projection().size).toBe(10);
    expect(
      manifest.records.map((e) => digest(readFileSync(folder + e.path))),
    ).toEqual(manifest.records.map((e) => e.digest));
    expect(records.map((r) => r.source)).toEqual([
      'local',
      'local',
      'synthetic',
      'hosted',
      'hosted',
    ]);
    expect(records.flatMap((r) => r.claims).map((c) => c.verdict)).toEqual([
      'Proven',
      'Contradicted',
      'Proven',
      'Contradicted',
      'Proven',
      'Contradicted',
    ]);
  });
  it('pins the installation and preserves the original comparison lock bytes', () => {
    expect(digest(inputs('boundary').base['package-lock.json'])).toBe(
      '54576dcb2496211e1e1581c856a26ea6ed2b9bc427875e40de83d26d249bcabe',
    );
    const prior = JSON.parse(
      readFileSync('evidence/p3/fixture-lock.json.txt', 'utf8'),
    ).packages;
    const current = JSON.parse(
      readFileSync('package-lock.json', 'utf8'),
    ).packages;
    for (const name of Object.keys(prior))
      if (name) expect(current[name]).toEqual(prior[name]);
  });
  it('keeps receipt, claim and case counts distinct', () => {
    const rows = filter(records, '', '', '');
    expect(rows).toHaveLength(6);
    expect(new Set(rows.map((row) => row.receipt.id)).size).toBe(5);
    expect(new Set(rows.map((row) => row.claim.caseId)).size).toBe(6);
    expect(filter(records, '', '', 'Proven')).toHaveLength(3);
    expect(filter(records, '', '', 'Contradicted')).toHaveLength(3);
    expect(filter(records, '', '', 'Weak')).toHaveLength(0);
    expect(filter(records, '', '', 'Unproven')).toHaveLength(0);
    expect(
      filter(records, ' TEN ', 'synthetic', 'Contradicted').map(
        (row) => row.claim.id,
      ),
    ).toEqual(['mixed-2']);
    expect(filter(records, 'ten', 'local', 'Contradicted')).toEqual([]);
    expect(filter(records, '', 'hosted', '').map((r) => r.receipt.id)).toEqual([
      'hosted-boundary',
      'hosted-already-green',
    ]);
    expect(matches(records, 9)).toEqual([]);
    expect(matches(records, 10).map((row) => row.claim.id)).toEqual([
      'boundary-1',
      'claim-1',
    ]);
    expect(matches(records, 11).map((row) => row.claim.id)).toEqual([
      'already-green-1',
      'claim-1',
    ]);
  });
});

describe('strict contracts', () => {
  it.each([
    '../escape',
    '%2e%2e/escape',
    '//evil.example',
    'https://evil.example',
    'javascript:alert(1)',
    'C:\\tmp',
    'data:text/html',
    'a?b',
    'x#y',
  ])('rejects destination %s', (path) => {
    expect(
      index.safeParse({ version: 1, records: [{ ...first, path }] }).success,
    ).toBe(false);
  });
  it.each([
    { version: 2 },
    { source: 'hosted' },
    { source: 'unknown' },
    { url: 'https://example.invalid' },
    { claims: [claim, claim] },
    { claims: [{ ...claim, caseId: 'wrong/name' }] },
    { claims: [{ ...claim, evidenceIds: ['base-1'] }] },
    { claims: [{ ...claim, observations: [] }] },
    {
      claims: [
        {
          ...claim,
          observations: claim.observations.map((o) => ({ ...o, actual: 1 })),
        },
      ],
    },
    { claims: [{ ...claim, quantity: 0 }] },
    { claims: [{ ...claim, expected: NaN }] },
    { claims: [{ ...claim, expected: Infinity }] },
    { claims: [{ ...claim, quantity: 1.5 }] },
    { claims: [{ ...claim, expected: -1 }] },
    { claims: [{ ...claim, quantity: Number.MAX_SAFE_INTEGER + 1 }] },
    { claims: [{ ...claim, excerpt: '<script>alert(1)</script>' }] },
    { claims: [{ ...claim, excerpt: '[click](javascript:alert(1))' }] },
    { claims: [{ ...claim, nextAction: '**fake**' }] },
    { claims: [{ ...claim, location: '../.env:1' }] },
    { claims: [{ ...claim, excerpt: 'X'.repeat(221) }] },
  ])('rejects inconsistent, unsafe or invalid record %#', (change) => {
    expect(record.safeParse({ ...local, ...change }).success).toBe(false);
  });
  it('rejects duplicate IDs, excessive counts and unexpected keys', () => {
    for (const records of [
      [first, first],
      Array(33).fill(first),
      [{ ...first, redirect: 'https://evil.example' }],
    ])
      expect(index.safeParse({ version: 1, records }).success).toBe(false);
  });
});

describe('bounded loader', () => {
  it('loads only indexed objects under the supplied root', async () => {
    const fetch = serve();
    expect(await request()).toEqual([
      ...records.slice(3),
      ...records.slice(0, 3),
    ]);
    expect(fetch.mock.calls.map(([url]) => url.href)).toEqual(
      ['index.json', ...manifest.records.map((e) => e.path)].map(
        (path) => root.href + path,
      ),
    );
  });
  it('rejects an unpinned empty replacement without adding samples', async () => {
    const fetch = serve({ 'index.json': '{"version":1,"records":[]}' });
    await expect(request()).rejects.toMatchObject({ kind: 'malformed' });
    expect(fetch).toHaveBeenCalledTimes(1);
  });
  it('accepts an empty history only with its independently configured pin', async () => {
    const body = '{"version":1,"records":[]}';
    vi.resetModules();
    vi.doMock('../../apps/dashboard/src/ledger.ts', async (importOriginal) => ({
      ...(await importOriginal<
        typeof import('../../apps/dashboard/src/ledger.ts')
      >()),
      reviewedIndex: digest(Buffer.from(body)),
    }));
    try {
      const { load: loadWithEmptyPin } =
        await import('../../apps/dashboard/src/load.ts');
      const fetch = serve({ 'index.json': body });
      expect(
        await loadWithEmptyPin(root, new AbortController().signal),
      ).toEqual([]);
      expect(fetch).toHaveBeenCalledTimes(1);
    } finally {
      vi.doUnmock('../../apps/dashboard/src/ledger.ts');
      vi.resetModules();
    }
  });
  it.each([
    ['missing', new Response(null, { status: 404 })],
    ['network', new Response(null, { status: 503 })],
    ['version', '{"version":2}'],
    ['malformed', '{'],
    ['malformed', ' '.repeat(65537)],
    [
      'malformed',
      new Response(null, { headers: { 'content-length': '65537' } }),
    ],
    [
      'malformed',
      JSON.stringify({
        ...manifest,
        records: [{ ...first, path: '../unsafe' }],
      }),
    ],
  ] as const)('fails closed on %s index %#', async (kind, body) => {
    const fetch = serve({ 'index.json': body });
    await expect(request()).rejects.toMatchObject({ kind });
    expect(fetch).toHaveBeenCalledTimes(1);
  });
  it('fails offline without a request', async () => {
    const fetch = serve();
    vi.stubGlobal('navigator', { onLine: false });
    await expect(request()).rejects.toMatchObject({ kind: 'offline' });
    expect(fetch).not.toHaveBeenCalled();
  });
  it.each([
    ['missing', new Response(null, { status: 404 })],
    ['malformed', read(first.path) + ' '],
    ['malformed', 'not json'],
    [
      'malformed',
      JSON.stringify({ ...local, claims: [{ ...claim, verdict: 'Weak' }] }),
    ],
    ['version', '{"version":3}'],
  ] as const)(
    'rejects the entire ledger on %s record %#',
    async (kind, body) => {
      serve({ [first.path]: body });
      await expect(request()).rejects.toMatchObject({ kind });
    },
  );
  it('rejects inconsistent index provenance even with a matching digest', async () => {
    serve({
      'index.json': JSON.stringify({
        version: 1,
        records: [{ ...first, source: 'hosted' }],
      }),
    });
    await expect(request()).rejects.toMatchObject({ kind: 'malformed' });
  });
  it('rejects a rewritten index with a self-consistent replacement record', async () => {
    const body = JSON.stringify({
      ...local,
      claims: [{ ...claim, verdict: 'Weak' }],
    });
    const hash = digest(Buffer.from(body));
    const path = first.id + '-' + hash + '.json';
    const fetch = serve({
      'index.json': JSON.stringify({
        version: 1,
        records: [{ ...first, path, digest: hash }],
      }),
      [path]: body,
    });
    await expect(request()).rejects.toMatchObject({ kind: 'malformed' });
    expect(fetch).toHaveBeenCalledTimes(1);
  });
});
