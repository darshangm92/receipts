import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

const read = (path: string) => readFileSync(path, 'utf8');
const guide = read('evidence/release/judge-guide.md');

it('routes release readers to the supplied and conditional distribution paths', () => {
  for (const section of ['supplied-bundle', 'conditional-public-checkout']) {
    const anchor = 'judge-guide.md#' + section;
    expect(guide.toLowerCase()).toContain('## ' + section.replaceAll('-', ' '));
    expect(read('README.md')).toContain('](evidence/release/' + anchor + ')');
    for (const file of ['handoff.md', 'codex-evidence-pack.md'])
      expect(read('evidence/release/' + file)).toContain('](' + anchor + ')');
  }
});

it('checks the supplied checksum and checkout before installation and rehearsal', () => {
  const commands = Array.from(
    guide.matchAll(/```sh\n([\s\S]*?)\n```/g),
    (m) => m[1],
  );
  const bundle = commands.find((block) =>
    block?.includes('git clone receipts.bundle'),
  );
  expect(bundle).toMatch(
    /sha256sum -c SHA256SUMS[\s\S]+git clone receipts\.bundle[\s\S]+git rev-parse HEAD/,
  );
  const steps = commands.join('\n').split('\n');
  let last = -1;
  for (const command of [
    'git clone receipts.bundle receipts-review',
    'npm ci',
    'npm run verify',
    'npm run demo -- boundary',
    'npm run demo -- already-green',
    'npm run verify:release -- --local',
    'npm run verify:release',
  ]) {
    const index = steps.indexOf(command);
    expect(index, command).toBeGreaterThan(last);
    last = index;
  }
});
