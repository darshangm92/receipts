import { execFileSync } from 'node:child_process';
import { lstatSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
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

// One canonical POSIX ustar representation. No directories, links, extension
// records or variable metadata. A byte comparison includes headers and padding.
export function archive(root: string, files: ReturnType<typeof inventory>) {
  const chunks: Buffer[] = [];
  for (const { path, size, sha256 } of files) {
    requireCheck(safe.test(path) && path.length < 100, 'UNSAFE_PATH');
    const bytes = readFileSync(join(root, path));
    requireCheck(
      size === bytes.length && digest(bytes) === sha256,
      'FILE_DRIFT',
    );
    const header = Buffer.alloc(512);
    header.write(path);
    header.write('0000644', 100);
    header.write('0000000', 108);
    header.write('0000000', 116);
    header.write(size.toString(8).padStart(11, '0'), 124);
    header.write('00000000000', 136);
    header.fill(32, 148, 156);
    header.write('0', 156);
    header.write('ustar\0' + '00', 257);
    header.write(
      header
        .reduce((a, b) => a + b, 0)
        .toString(8)
        .padStart(6, '0') + '\0 ',
      148,
    );
    chunks.push(header, bytes, Buffer.alloc((512 - (size % 512)) % 512));
  }
  return Buffer.concat([...chunks, Buffer.alloc(1024)]);
}

export function verifyArchive(actual: Buffer, expected: Buffer) {
  requireCheck(actual.equals(expected), 'ARCHIVE_DRIFT');
}
if (isEntry(import.meta)) {
  const expected = archive(dist, reviewedAssets());
  const target = process.argv[2];
  requireCheck(target && target.endsWith('/artifact.tar'), 'ARCHIVE_TARGET');
  writeFileSync(target, expected, { flag: 'wx' });
  verifyArchive(readFileSync(target), archive(dist, reviewedAssets()));
  console.log('Reviewed dist and archive verified', digest(expected));
}
