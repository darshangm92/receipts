import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { crc32, deflateRawSync } from 'node:zlib';
import { digest } from '../../packages/action/src/archive.ts';
import { Pr, type Api } from '../../packages/action/src/github.ts';
import {
  collect,
  context,
  type Policy,
} from '../../packages/action/src/report.ts';
import { workflowPath } from '../../packages/action/src/snapshot.ts';

export function archive(
  bytes: Buffer,
  deflate = false,
  descriptor = false,
  data: Buffer = deflate ? deflateRawSync(bytes) : bytes,
) {
  const name = Buffer.from('receipt.json');
  const local = Buffer.alloc(30),
    central = Buffer.alloc(46),
    end = Buffer.alloc(22),
    tail = Buffer.alloc(descriptor ? 16 : 0);
  local.writeUInt32LE(0x04034b50);
  local.writeUInt16LE(name.length, 26);
  central.writeUInt32LE(0x02014b50);
  central.writeUInt16LE(name.length, 28);
  central.writeUInt16LE(descriptor ? 8 : 0, 8);
  local.writeUInt16LE(descriptor ? 8 : 0, 6);
  central.writeUInt16LE(deflate ? 8 : 0, 10);
  local.writeUInt16LE(deflate ? 8 : 0, 8);
  for (const [index, value] of [
    crc32(bytes),
    data.length,
    bytes.length,
  ].entries()) {
    central.writeUInt32LE(value, 16 + index * 4);
    if (descriptor) tail.writeUInt32LE(value, 4 + index * 4);
    else local.writeUInt32LE(value, 14 + index * 4);
  }
  if (descriptor) tail.writeUInt32LE(0x08074b50);
  end.writeUInt32LE(0x06054b50);
  end.writeUInt16LE(1, 8);
  end.writeUInt16LE(1, 10);
  end.writeUInt32LE(central.length + name.length, 12);
  end.writeUInt32LE(local.length + name.length + data.length + tail.length, 16);
  return Buffer.concat([local, name, data, tail, central, name, end]);
}
export async function fixture(quantity = 10, expected = 90000) {
  const p: Policy = {
    repository: 'owner/repo',
    id: 22,
    branch: 'main',
    evaluator: 'a'.repeat(40),
    image: 'b'.repeat(64),
  };
  const repository = { full_name: p.repository, id: p.id };
  const base = '1'.repeat(40),
    head = '2'.repeat(40),
    merge = '3'.repeat(40);
  const pr = Pr.parse({
    number: 5,
    title:
      'Fix the price for 10 units to 90000 paise in test boundary/boundary.',
    body: 'User material @example [click](https://example.invalid) TOKEN_CANARY',
    state: 'open',
    author_association: 'MEMBER',
    head: { repo: repository, sha: head, ref: 'change' },
    base: { repo: repository, sha: base, ref: 'main' },
  });
  const run = {
    id: 100,
    run_attempt: 1,
    path: workflowPath,
    event: 'pull_request',
    workflow_id: 70,
    head_sha: head,
    repository,
    head_repository: repository,
    pull_requests: [{ number: 5, head: pr.head, base: pr.base }],
    status: 'completed',
    conclusion: 'success',
  };
  const routes = new Map<string, unknown>();
  function blob(path: string, content: string) {
    const bytes = Buffer.from(content);
    const sha = createHash('sha1')
      .update('blob ' + bytes.length + '\0')
      .update(bytes)
      .digest('hex');
    routes.set('git/blobs/' + sha, {
      size: bytes.length,
      sha,
      encoding: 'base64',
      content: bytes.toString('base64'),
    });
    return { path, type: 'blob', mode: '100644', sha };
  }
  const workflow = blob(workflowPath, 'trusted workflow');
  const production = 'fixtures/mini-cpq/src/pricing.ts';
  const old = blob(
      production,
      readFileSync('fixtures/mini-cpq/scenarios/base/pricing.ts', 'utf8'),
    ),
    fresh = blob(production, readFileSync(production, 'utf8'));
  const test = blob(
    'fixtures/mini-cpq/scenarios/boundary.test.ts',
    readFileSync('fixtures/mini-cpq/scenarios/boundary.ts', 'utf8')
      .replace('Total(10)', 'Total(' + quantity + ')')
      .replace('90000', String(expected)),
  );
  for (const sha of [base, head, merge])
    routes.set('git/commits/' + sha, {
      sha,
      tree: { sha },
      parents: sha === merge ? [] : [{ sha: merge }],
    });
  const headTree = {
    sha: head,
    truncated: false,
    tree: [workflow, fresh, test],
  };
  for (const ref of [base, merge])
    routes.set('git/trees/' + ref + '?recursive=1', {
      sha: ref,
      truncated: false,
      tree: [workflow, old],
    });
  routes.set('git/trees/' + head + '?recursive=1', headTree);
  routes.set('compare/' + base + '...' + head, {
    base_commit: { sha: base },
    merge_base_commit: { sha: merge },
  });
  routes.set('actions/runs/100', run);
  routes.set('pulls/5', pr);
  routes.set('actions/workflows/receipts-evaluate.yml', {
    id: 70,
    path: workflowPath,
    state: 'active',
  });
  routes.set('contents/' + workflowPath + '?ref=main', {
    sha: workflow.sha,
    type: 'file',
  });
  const user = { id: 41898282, login: 'github-actions[bot]', type: 'Bot' };
  const comments: {
    id: number;
    user: typeof user;
    issue_url: string;
    body: string;
  }[] = [];
  routes.set('issues/5/comments?per_page=100', comments);
  const writes: string[] = [];
  let zip = Buffer.alloc(0);
  const api: Api = {
    async read(path) {
      if (!routes.has(path)) throw new Error('UNEXPECTED_ROUTE');
      return structuredClone(routes.get(path));
    },
    async archive(id) {
      if (id !== 9) throw new Error('ARTIFACT_ID');
      return zip;
    },
    async write(path, method, body) {
      writes.push(method + ' ' + path);
      if (method === 'POST') {
        const comment = {
          id: 123,
          user,
          issue_url: 'https://api.github.com/repos/owner/repo/issues/5',
          body,
        };
        comments.push(comment);
        routes.set('issues/comments/123', comment);
      } else {
        const c = comments.find((x) => 'issues/comments/' + x.id === path);
        if (!c) throw new Error('UNKNOWN_TARGET');
        c.body = body;
      }
    },
  };
  const trigger = { run: 100, attempt: 1 };
  const ctx = await context(api, p, trigger);
  const payload = collect(ctx, (_s, t, side) => ({
    kind: 'assertion',
    call: t.example,
    expected: 90000,
    actual: side === 'base' ? 100000 : 90000,
    outcome: side === 'base' ? 'mismatch' : 'pass',
  }));
  function setArtifact(input: unknown) {
    return setArchive(archive(Buffer.from(JSON.stringify(input)), true, true));
  }
  function setArchive(bytes: Buffer) {
    zip = Buffer.from(bytes);
    const name = 'receipts-100-' + run.run_attempt;
    const artifact = {
      id: 9,
      name,
      size_in_bytes: zip.length,
      expired: false,
      digest: 'sha256:' + digest(zip),
      workflow_run: {
        id: 100,
        repository_id: 22,
        head_repository_id: 22,
        head_sha: head,
      },
    };
    routes.set('actions/runs/100/artifacts?name=' + name, {
      total_count: 1,
      artifacts: [artifact],
    });
    return artifact;
  }
  const artifact = setArtifact(payload);
  return {
    p,
    pr,
    repository,
    ctx,
    run,
    trigger,
    api,
    headTree,
    routes,
    test,
    workflow,
    comments,
    writes,
    payload,
    setArtifact,
    setArchive,
    artifact,
    user,
  };
}
