import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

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
  for (const c of cases) {
    const id = field(c.id);
    const row = rows.find((r) => r.id === id);
    if (!row) throw new Error('MISSING_LABEL');
    field(c.family);
    field(c.premise);
    const refs = unique(list(c.caseRefs).map(field));
    const claims = list(c.claims).map(record);
    const claimIds = unique(
      claims.map((claim) => {
        field(claim.type);
        field(claim.text);
        return field(claim.id);
      }),
    );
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
      for (const link of unique(list(e.links).map(field))) {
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
  if (actual !== expected) throw new Error('FREEZE_MISMATCH');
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
  const actual = checkDigest(
    parts,
    readFileSync(root + 'freeze.sha256', 'utf8').trim(),
  );
  validatePartition(
    JSON.parse(casesBytes.toString('utf8')),
    JSON.parse(labelBytes.toString('utf8')),
    18,
  );
  console.log(
    '24 frozen scenarios (18 development, 6 reserved); SHA-256 ' + actual,
  );
}
if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
)
  verifyFreeze();
