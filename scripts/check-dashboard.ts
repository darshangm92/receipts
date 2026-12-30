import { readFileSync, readdirSync } from 'node:fs';
import { verifyLedger } from './public-ledger.ts';

const output = 'apps/dashboard/dist/';
verifyLedger(output + 'ledger');
const files = readdirSync(output, {
  recursive: true,
  withFileTypes: true,
}).filter((e) => e.isFile());
const assets = files.filter((f) => f.parentPath.endsWith('assets'));
if (
  files.length !== readdirSync(output + 'ledger').length + assets.length + 3 ||
  !['index.html', 'favicon.svg', 'third-party.txt'].every((name) =>
    files.some((f) => f.name === name),
  ) ||
  assets.length !== 2 ||
  !assets.every((f) => /^index-[\w-]+\.(js|css)$/.test(f.name))
)
  throw new Error('UNEXPECTED_BUILD_OUTPUT');
const html = readFileSync(output + 'index.html', 'utf8');
if (
  !html.includes('href="./favicon.svg"') ||
  !files.some((f) => f.name === 'favicon.svg')
)
  throw new Error('MISSING_FAVICON');
for (const file of assets) {
  if (!html.includes('/receipts/assets/' + file.name))
    throw new Error('WRONG_ASSET_BASE');
  const text = readFileSync(output + 'assets/' + file.name, 'utf8');
  if (
    /node:child_process|node:fs|[A-Z]:\\Users\\|\/home\/|GITHUB_TOKEN|OPENAI_API_KEY|sk-[a-zA-Z0-9]{20,}|raw_model_text|\.receipts\/reports/i.test(
      text,
    )
  )
    throw new Error('PRIVATE_OR_NODE_CONTENT');
}
console.log(
  'Checked production assets, project base and reviewed ledger bytes.',
);
