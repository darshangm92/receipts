import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export function assertSupportedNode(version: string): void {
  if (!/^24\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)$/.test(version)) {
    throw new Error(`Receipts requires Node.js 24.x (received ${version}).`);
  }
}

const entryPoint = process.argv[1];
if (entryPoint && resolve(entryPoint) === fileURLToPath(import.meta.url)) {
  try {
    assertSupportedNode(process.versions.node);
    console.log(`Node.js ${process.versions.node} is supported.`);
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  }
}
