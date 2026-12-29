import {
  lstatSync,
  mkdirSync,
  mkdtempSync,
  realpathSync,
  rmSync,
} from 'node:fs';
import { dirname, join } from 'node:path';

function directory(path: string) {
  const stat = lstatSync(path, { bigint: true });
  if (
    !stat.isDirectory() ||
    stat.isSymbolicLink() ||
    realpathSync.native(path) !== path
  )
    throw new Error('UNSAFE_DIRECTORY');
  return () => {
    const current = lstatSync(path, { bigint: true });
    if (
      !current.isDirectory() ||
      current.isSymbolicLink() ||
      realpathSync.native(path) !== path ||
      current.dev !== stat.dev ||
      current.ino !== stat.ino ||
      current.birthtimeNs !== stat.birthtimeNs
    )
      throw new Error('DIRECTORY_REPLACED');
  };
}

function ensure(path: string) {
  try {
    mkdirSync(path);
  } catch (error) {
    if (!(error instanceof Error && 'code' in error && error.code === 'EEXIST'))
      throw error;
  }
  return directory(path);
}

// Trusted local use only. Checks at each boundary cannot prevent concurrent host races.
export function allocate(
  area:
    | 'scenarios'
    | 'comparisons'
    | 'probes'
    | 'reports'
    | 'measurements'
    | 'mutations',
) {
  if (
    ![
      'scenarios',
      'comparisons',
      'probes',
      'reports',
      'measurements',
      'mutations',
    ].includes(area)
  )
    throw new Error('INVALID_AREA');
  const repo = realpathSync.native('.');
  const checkRepo = directory(repo);
  const parent = join(repo, '.receipts');
  const checkParent = ensure(parent);
  const scratch = join(parent, area);
  const checkScratch = ensure(scratch);
  const root = mkdtempSync(join(scratch, 'run-'));
  if (dirname(root) !== scratch) throw new Error('UNSAFE_ALLOCATION');
  const checkRoot = directory(root);
  function verify() {
    checkRepo();
    checkParent();
    checkScratch();
    checkRoot();
  }
  verify();
  return Object.freeze({
    root,
    verify,
    cleanup() {
      verify();
      rmSync(root, { recursive: true, maxRetries: 3 });
    },
  });
}
export { directory as trackDirectory };
