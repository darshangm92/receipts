import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { isEntry } from './entry.ts';

const revision = '3fa7e55b5ac85d8a97cf985465f53cd7c699c5bc';
const approved =
  '14a944fe26c23a68335635b1e77404291f8ad58711a19637f5269217db06b3a1';

const root = 'eval/golden-prs/';
const files = [
  'cases/development.json',
  'labels/development.json',
  'holdout/cases.json',
  'holdout/labels.json',
] as const;

// Fixed order, path and NUL-delimited UTF-8 JSON. Holdout bytes are hashed
// without parsing or emitting the reserved records in routine verification.
export function digest(parts: readonly Buffer[]): string {
  if (parts.length !== files.length) throw new Error('FREEZE_FILE_COUNT');
  const hash = createHash('sha256');
  for (const [i, bytes] of parts.entries()) {
    hash
      .update(files[i] + '\0')
      .update(bytes)
      .update('\0');
  }
  return hash.digest('hex');
}

function record(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value))
    throw new Error('INVALID_RECORD');
  return { ...value };
}
function list(value: unknown): unknown[] {
  if (!Array.isArray(value)) throw new Error('EXPECTED_ARRAY');
  return value;
}
function field(value: unknown): string {
  if (typeof value !== 'string' || !value.trim())
    throw new Error('EXPECTED_TEXT');
  return value;
}
function unique(values: string[]): Set<string> {
  const ids = new Set(values);
  if (ids.size !== values.length) throw new Error('DUPLICATE_ID');
  return ids;
}
const normalize = (value: unknown) =>
  field(value).normalize('NFKC').trim().toLowerCase().replace(/\s+/gu, ' ');
export function validatePartition(
  inputs: unknown,
  labels: unknown,
  count: number,
): Set<string> {
  const cases = list(inputs).map(record);
  const rows = list(labels).map(record);
  const ids = unique(cases.map((c) => field(c.id)));
  const labelled = unique(rows.map((row) => field(row.id)));
  if (ids.size !== count || labelled.size !== count)
    throw new Error('PARTITION_COUNT');
  const fingerprints = new Set<string>();
  const allClaims = new Set<string>();
  for (const c of cases) {
    const id = field(c.id);
    const row = rows.find((r) => r.id === id);
    if (!row) throw new Error('MISSING_LABEL');
    field(c.family);
    field(c.premise);
    const refs = unique(list(c.caseRefs).map(field));
    if (
      !/^[a-z0-9-]+$/.test(id) ||
      [...refs].some(
        (ref) =>
          !ref.startsWith(id + '/') || !/^[a-z0-9-]+\/[a-z0-9-]+$/.test(ref),
      )
    )
      throw new Error('INVALID_REFERENCE');
    const claims = list(c.claims).map(record);
    const claimIds = unique(
      claims.map((claim) => {
        if (
          ![
            'fix',
            'feature',
            'detection',
            'refactor',
            'named-tests',
            'documentation',
            'unsupported',
          ].includes(field(claim.type))
        )
          throw new Error('UNKNOWN_CLAIM_TYPE');
        field(claim.text);
        if (allClaims.has(field(claim.id))) throw new Error('DUPLICATE_ID');
        allClaims.add(field(claim.id));
        return field(claim.id);
      }),
    );
    const fingerprint = JSON.stringify([
      normalize(c.premise),
      claims.map((x) => normalize(x.text)).sort(),
    ]);
    if (fingerprints.has(fingerprint)) throw new Error('DUPLICATE_CONTENT');
    fingerprints.add(fingerprint);
    const expectations = list(row.expectations).map(record);
    const expectedIds = unique(expectations.map((e) => field(e.claim)));
    if (!claimIds.size || expectedIds.size !== claimIds.size)
      throw new Error('CLAIM_COUNT');
    for (const e of expectations) {
      if (!claimIds.has(field(e.claim)) || !field(e.claim).startsWith(id + '-'))
        throw new Error('CLAIM_ID');
      if (
        !['Proven', 'Weak', 'Unproven', 'Contradicted'].includes(
          field(e.expected),
        )
      )
        throw new Error('UNKNOWN_LABEL');
      field(e.reason);
      field(e.failure);
      const links = unique(list(e.links).map(field));
      const type = claims.find((x) => x.id === e.claim)?.type;
      if (
        (type === 'documentation' || type === 'unsupported') &&
        (e.expected !== 'Unproven' || links.size)
      )
        throw new Error('UNSUPPORTED_MAPPING');
      if (e.expected !== 'Unproven' && !links.size)
        throw new Error('MISSING_LINK');
      for (const link of links) {
        if (!refs.has(link) || !link.startsWith(id + '/'))
          throw new Error('UNKNOWN_LINK');
      }
    }
  }
  return ids;
}

export function checkDigest(
  parts: readonly Buffer[],
  expected: string,
): string {
  const actual = digest(parts);
  if (actual !== expected || expected !== approved)
    throw new Error('FREEZE_MISMATCH');
  return actual;
}

export function verifyFreeze(): void {
  const [inputs, labels, ...reserved] = files;
  const casesBytes = readFileSync(root + inputs);
  const labelBytes = readFileSync(root + labels);
  const parts = [
    casesBytes,
    labelBytes,
    ...reserved.map((name) => readFileSync(root + name)),
  ];
  const pin = readFileSync(root + 'freeze.sha256', 'utf8');
  if (pin !== approved + '\n') throw new Error('FREEZE_MISMATCH');
  const actual = checkDigest(parts, approved);
  function original(name: string) {
    return execFileSync(
      'git',
      [
        '--no-replace-objects',
        '--no-lazy-fetch',
        'cat-file',
        'blob',
        revision + ':' + root + name,
      ],
      { timeout: 5000, stdio: ['ignore', 'pipe', 'pipe'] },
    );
  }
  if (original('freeze.sha256').toString() !== pin)
    throw new Error('UNTRUSTED_PIN');
  checkDigest(files.map(original), approved);
  const labelsData: unknown = JSON.parse(labelBytes.toString('utf8'));
  const ids = validatePartition(
    JSON.parse(casesBytes.toString('utf8')),
    labelsData,
    18,
  );
  const expectations = list(labelsData).flatMap((row) =>
    list(record(row).expectations),
  ).length;
  console.log(
    'Validated development: ' +
      ids.size +
      ' scenarios, ' +
      expectations +
      ' expectations. Recorded: 6 reserved scenarios (hash only). P2 ' +
      revision +
      ' SHA-256 ' +
      actual,
  );
}
if (isEntry(import.meta)) {
  try {
    verifyFreeze();
  } catch {
    console.error(
      'FREEZE_VERIFICATION_FAILED: require approved P2 history, pin and files.',
    );
    process.exitCode = 1;
  }
}
