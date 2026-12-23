import { realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export function isEntry(meta: ImportMeta): boolean {
  if (typeof meta.main === 'boolean') return meta.main;
  // Earlier Node 24 releases lack import.meta.main.
  if (
    process.execArgv.some(
      (arg) => arg === '-e' || arg === '--eval' || arg.startsWith('--eval='),
    )
  )
    return false;
  const entry = process.argv[1];
  return (
    !!entry &&
    entry !== '-' &&
    realpathSync.native(entry) === realpathSync.native(fileURLToPath(meta.url))
  );
}
