import process from 'node:process';
import console from 'node:console';
import { Buffer } from 'node:buffer';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { rolldown } from 'rolldown';
import { createHash } from 'node:crypto';

const dest = 'packages/action/dist/action.mjs';
const bundle = await rolldown({
  input: 'packages/action/src/entry.ts',
  platform: 'node',
  external: [/^node:/],
  treeshake: true,
});
try {
  const { output } = await bundle.generate({
    format: 'esm',
    minify: true,
    comments: { legal: true },
  });
  if (
    output.length !== 1 ||
    output[0].type !== 'chunk' ||
    output[0].imports.some((p) => !p.startsWith('node:'))
  )
    throw new Error('NON_STANDALONE_BUNDLE');
  const bytes = Buffer.from(output[0].code.replaceAll('\r\n', '\n'));
  if (process.argv[2] === '--check') {
    if (!readFileSync(process.argv[3] ?? dest).equals(bytes))
      throw new Error('BUNDLE_DRIFT');
  } else {
    mkdirSync('packages/action/dist', { recursive: true });
    writeFileSync(dest, bytes);
  }
  console.log(
    dest,
    bytes.length,
    createHash('sha256').update(bytes).digest('hex'),
  );
} finally {
  await bundle.close();
}
