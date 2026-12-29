// Child process only. Exercise the shipped ESM publisher against in-memory
// responses. No GitHub request or untrusted source execution.
import { writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { allocate } from '../../scripts/scratch.ts';
import { collect, context } from '../../packages/action/src/report.ts';
import { fixture } from './github-fixture.ts';

const f = await fixture(11, 110000);
f.pr.title =
  'Test boundary/boundary detects the old defect for quantityTotal(11) with expected 110000.';
f.pr.body = '';
const ctx = await context(f.api, f.p, f.trigger);
f.setArtifact(
  collect(ctx, (_, test, side) => ({
    kind: 'assertion',
    call: test.example,
    expected: 110000,
    actual: side === 'base' ? 99000 : 110000,
    outcome: side === 'base' ? 'mismatch' : 'pass',
  })),
);
const dir = allocate('probes');
try {
  const path = join(dir.root, 'event.json');
  writeFileSync(
    path,
    JSON.stringify({
      action: 'completed',
      repository: f.repository,
      workflow_run: f.run,
    }),
    { flag: 'wx' },
  );
  Object.assign(process.env, {
    INPUT_MODE: 'publish',
    INPUT_TOKEN: 'fixture',
    GITHUB_REPOSITORY: f.p.repository,
    GITHUB_REPOSITORY_ID: String(f.p.id),
    RECEIPTS_BASE: 'main',
    RECEIPTS_EVALUATOR: f.p.evaluator,
    RECEIPTS_IMAGE: f.p.image,
    GITHUB_EVENT_PATH: path,
    GITHUB_EVENT_NAME: 'workflow_run',
    GITHUB_REF: 'refs/heads/main',
  });
  const root = 'https://api.github.com/repos/owner/repo/';
  const storage = 'https://fixture.blob.core.windows.net/file';
  globalThis.fetch = async (input, init) => {
    const url = String(input);
    if (url === storage && !init?.headers)
      return new Response(new Uint8Array(await f.api.archive(9)));
    if (!url.startsWith(root)) throw new Error('OUT_OF_SCOPE');
    const route = url.slice(root.length);
    if (route === 'actions/artifacts/9/zip')
      return new Response(null, {
        status: 302,
        headers: { location: storage },
      });
    if (
      route === 'issues/5/comments' &&
      init?.method === 'POST' &&
      typeof init.body === 'string'
    ) {
      console.log(init.body);
      return new Response('{}');
    }
    if (route.startsWith('git/commits/'))
      console.log('checked parent metadata');
    return Response.json(await f.api.read(route));
  };
  await import(pathToFileURL(resolve('packages/action/dist/action.mjs')).href);
} finally {
  dir.cleanup();
}
