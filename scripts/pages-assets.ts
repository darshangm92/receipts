import { execFileSync } from 'node:child_process';
import { lstatSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { digest, requireCheck } from '../packages/action/src/archive.ts';
import { isEntry } from './entry.ts';

export const manifestPath = 'evidence/release/corrected-01/assets.json';
export const dist = 'apps/dashboard/dist';
const safe =
  /^(?:index\.html|favicon\.svg|third-party\.txt|assets\/index-[\w-]+\.(?:js|css)|ledger\/[\w.-]+\.(?:json|txt))$/;

// Hash tracked inputs using worktree bytes. The output manifest and later
// deployment metadata are deliberately outside the input set.
export function inputs() {
  const files = execFileSync(
    'git',
    [
      'ls-files',
      '-z',
      '--',
      'apps/dashboard/src',
      'apps/dashboard/public',
      'apps/dashboard/index.html',
      'apps/dashboard/vite.config.ts',
      'apps/dashboard/package.json',
      'fixtures/mini-cpq/src',
      'fixtures/mini-cpq/scenarios/s1',
      'packages/core/src',
      'package.json',
      'package-lock.json',
      'evidence/s1/receipt.json',
      'evidence/s2/receipt.json',
    ],
    { encoding: 'utf8' },
  )
    .split('\0')
    .filter(Boolean)
    .sort();
  requireCheck(
    files.includes('apps/dashboard/public/ledger/index.json'),
    'MISSING_INPUTS',
  );
  return digest(
    Buffer.from(JSON.stringify(files.map((f) => [f, digest(readFileSync(f))]))),
  );
}

export function inventory(root: string) {
  const files: string[] = [];
  function walk(prefix: string) {
    const dir = join(root, prefix);
    requireCheck(lstatSync(dir).isDirectory(), 'UNSAFE_DIRECTORY');
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const name = prefix + entry.name;
      if (entry.isDirectory() && (name === 'assets' || name === 'ledger'))
        walk(name + '/');
      else {
        requireCheck(
          entry.isFile() && safe.test(name) && name.length < 100,
          'UNSAFE_PATH',
        );
        files.push(name);
      }
    }
  }
  walk('');
  return files.sort().map((path) => {
    const file = join(root, path);
    const stat = lstatSync(file);
    requireCheck(
      stat.isFile() &&
        stat.nlink === 1 &&
        stat.size > 0 &&
        stat.size <= 2_000_000,
      'UNSAFE_FILE',
    );
    const bytes = readFileSync(file);
    return { path, size: bytes.length, sha256: digest(bytes) };
  });
}

export function reviewedAssets() {
  const files = inventory(dist);
  const expected: unknown = JSON.parse(readFileSync(manifestPath, 'utf8'));
  requireCheck(
    isDeepStrictEqual(expected, { version: 1, inputs: inputs(), files }),
    'DIST_DRIFT',
  );
  return files;
}

// Validate the archive as inert blocks. Accept only the short, ordinary
// headers emitted by tar -C dist -cf ... . and the reviewed directory set.
const zero = (bytes: Buffer) => bytes.every((byte) => byte === 0);
function octal(bytes: Buffer) {
  const text = bytes.toString('latin1');
  requireCheck(/^[0-7]+[\0 ]{1,2}$/.test(text), 'TAR_NUMBER');
  return Number.parseInt(text, 8);
}
export function verifyArchive(
  actual: Buffer,
  files: ReturnType<typeof inventory>,
) {
  const pending = new Map(files.map((f) => ['./' + f.path, f]));
  const dirs = new Set([
    './',
    ...files
      .filter((f) => f.path.includes('/'))
      .map((f) => './' + f.path.split('/')[0] + '/'),
  ]);
  requireCheck(
    pending.size === files.length &&
      files.every((f) => safe.test(f.path) && f.path.length < 98),
    'UNSAFE_PATH',
  );
  requireCheck(
    actual.length % 512 === 0 && actual.length <= 4_000_000,
    'TAR_LENGTH',
  );
  let pos = 0;
  while (pos < actual.length) {
    const h = actual.subarray(pos, pos + 512);
    if (zero(h)) break;
    const magic = h.toString('latin1', 257, 265);
    requireCheck(
      (magic === 'ustar  \0' || magic === 'ustar\x0000') &&
        zero(h.subarray(157, 257)) &&
        zero(h.subarray(345)),
      'TAR_HEADER',
    );
    const check = h.reduce(
      (sum, b, i) => sum + (i >= 148 && i < 156 ? 32 : b),
      0,
    );
    requireCheck(octal(h.subarray(148, 156)) === check, 'TAR_CHECKSUM');
    const end = h.indexOf(0);
    requireCheck(
      end > 0 && end < 100 && zero(h.subarray(end, 100)),
      'TAR_NAME',
    );
    const name = h.toString('latin1', 0, end);
    const size = octal(h.subarray(124, 136));
    pos += 512;
    if (h[156] === 53) {
      requireCheck(size === 0 && dirs.delete(name), 'TAR_DIRECTORY');
      continue;
    }
    const file = pending.get(name);
    requireCheck(h[156] === 48 && file && file.size === size, 'TAR_FILE');
    pending.delete(name);
    const next = pos + Math.ceil(size / 512) * 512;
    requireCheck(
      next <= actual.length &&
        digest(actual.subarray(pos, pos + size)) === file.sha256 &&
        zero(actual.subarray(pos + size, next)),
      'TAR_PAYLOAD',
    );
    pos = next;
  }
  requireCheck(
    !dirs.size &&
      !pending.size &&
      actual.length - pos >= 1024 &&
      zero(actual.subarray(pos)),
    'TAR_INCOMPLETE',
  );
}
if (isEntry(import.meta)) {
  const files = reviewedAssets();
  const target = process.argv[2];
  if (target === '--dist') console.log('Reviewed dist verified', files.length);
  else {
    requireCheck(target && target.endsWith('/artifact.tar'), 'ARCHIVE_TARGET');
    const stat = lstatSync(target);
    requireCheck(
      stat.isFile() && stat.nlink === 1 && stat.size <= 4_000_000,
      'ARCHIVE_SIZE',
    );
    const bytes = readFileSync(target);
    verifyArchive(bytes, files);
    console.log('Reviewed dist and archive verified', digest(bytes));
  }
}
