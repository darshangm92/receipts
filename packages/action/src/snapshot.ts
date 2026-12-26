import { createHash } from 'node:crypto';
import { z } from 'zod';
import { discover } from '../../core/src/evidence/discover.ts';
import { pins } from '../../core/src/evidence/profile.ts';
import { hash, sha } from '../../core/src/contracts/records.ts';
import {
  sourceDigest,
  Source,
  reconcile,
} from '../../core/src/claims/proposals.ts';
import { digest, requireCheck } from './archive.ts';
import { integer, type Api, type Pr } from './github.ts';

export const workflowPath = '.github/workflows/receipts-evaluate.yml';
export const Identity = z.strictObject({
  version: z.literal(1),
  repository: integer,
  pr: integer,
  run: integer,
  attempt: integer,
  workflow: integer,
  base: sha,
  head: sha,
  mergeBase: sha,
  source: hash,
  evaluator: sha,
  image: hash,
});
export type Identity = z.infer<typeof Identity>;
const entry = z.object({
  path: z.string().min(1).max(512),
  type: z.enum(['tree', 'blob', 'commit']),
  mode: z.string(),
  sha,
});
const Tree = z.object({
  truncated: z.literal(false),
  tree: z.array(entry).max(16000),
});
type Entry = z.infer<typeof entry>;
const prefix = 'fixtures/mini-cpq/';
const prod = /^src\/(pricing|policies)\.ts$/;
const testPath = /^scenarios\/([a-z][a-z0-9-]{0,39})\.test\.ts$/;
async function tree(api: Api, revision: string) {
  const result = Tree.parse(
    await api.read('git/trees/' + sha.parse(revision) + '?recursive=1'),
  );
  const entries = new Map<string, Entry>();
  for (const row of result.tree) {
    requireCheck(!entries.has(row.path), 'DUPLICATE_PATH');
    entries.set(row.path, row);
  }
  return entries;
}
async function blob(api: Api, row: Entry | undefined, maximum: number) {
  requireCheck(row?.mode === '100644' && row.type === 'blob', 'UNSAFE_FILE');
  const data = z
    .object({
      sha,
      size: z.int().min(0).max(maximum),
      encoding: z.literal('base64'),
      content: z.string().max(maximum * 2 + 16),
    })
    .parse(await api.read('git/blobs/' + row.sha));
  const bytes = Buffer.from(data.content, 'base64');
  requireCheck(
    data.sha === row.sha &&
      data.size === bytes.length &&
      createHash('sha1')
        .update('blob ' + bytes.length + '\0')
        .update(bytes)
        .digest('hex') === row.sha,
    'BLOB_INTEGRITY',
  );
  return new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(
    bytes,
  );
}
export async function snapshot(api: Api, pr: Pr, trustedWorkflow: string) {
  const comparison = z
    .object({
      base_commit: z.object({ sha }),
      merge_base_commit: z.object({ sha }),
    })
    .parse(await api.read('compare/' + pr.base.sha + '...' + pr.head.sha));
  requireCheck(comparison.base_commit.sha === pr.base.sha, 'COMPARE_BASE');
  const mergeBase = comparison.merge_base_commit.sha;
  const [base, head, tip] = await Promise.all([
    tree(api, mergeBase),
    tree(api, pr.head.sha),
    tree(api, pr.base.sha),
  ]);
  for (const t of [base, head, tip])
    requireCheck(
      t.get(workflowPath)?.sha === trustedWorkflow &&
        t.get(workflowPath)?.mode === '100644',
      'WORKFLOW_CONTENT',
    );
  const paths = new Set([...base.keys(), ...head.keys()]);
  const profilePaths = [...paths].filter((path) =>
    path.toLowerCase().startsWith(prefix),
  );
  requireCheck(
    new Set(profilePaths.map((path) => path.toLowerCase())).size ===
      profilePaths.length,
    'AMBIGUOUS_PATH',
  );
  const tests = [];
  for (const path of paths) {
    const a = base.get(path),
      b = head.get(path);
    if (a?.sha === b?.sha && a?.mode === b?.mode) continue;
    if ((!a || a.type === 'tree') && (!b || b.type === 'tree')) continue;
    const relative = path.slice(prefix.length);
    const match = testPath.exec(relative);
    requireCheck(
      path.startsWith(prefix) &&
        (prod.test(relative) || match) &&
        b?.mode === '100644' &&
        (!a || a.mode === '100644'),
      'UNSUPPORTED_DIFF',
    );
    if (match) {
      requireCheck(tests.length < 10, 'CASE_LIMIT');
      const after = await blob(api, b, 4096),
        before = a ? await blob(api, a, 4096) : null;
      const title = /^it\('([a-z][a-z0-9-]{0,39})'/m.exec(after)?.[1];
      const site = title && discover(before, after, title);
      requireCheck(site && site.example, 'UNSUPPORTED_CASE');
      tests.push({
        id: match[1] + '/' + title,
        path: relative,
        title,
        before,
        after,
        example: site.example,
        testBlob: b.sha,
      });
    }
  }
  requireCheck(
    tests.length && new Set(tests.map((t) => t.title)).size === tests.length,
    'NO_UNIQUE_CASES',
  );
  async function production(t: Map<string, Entry>) {
    const files: Record<string, string> = {};
    for (const file of ['src/pricing.ts', 'src/policies.ts'])
      if (t.has(prefix + file))
        files[file] = await blob(api, t.get(prefix + file), 65536);
    return files;
  }
  const files = { base: await production(base), head: await production(head) };
  return { mergeBase, tests, files };
}
export type Snapshot = Awaited<ReturnType<typeof snapshot>>;
export function prSource(pr: Pr) {
  return Source.parse({ version: 1, title: pr.title, body: pr.body ?? '' });
}
export function sourceHash(pr: Pr) {
  return sourceDigest(prSource(pr));
}
export function knownDefect(s: Snapshot, target: string) {
  return (
    target === 'src/pricing.ts#quantityTotal' &&
    digest(s.files.base['src/pricing.ts'] ?? '') === pins.base
  );
}
export function declarations(pr: Pr, s: Snapshot) {
  const source = prSource(pr);
  const claims = [];
  for (const field of ['title', 'body'] as const) {
    for (const line of source[field].matchAll(/[^\r\n]+/g)) {
      const excerpt = line[0],
        start = line.index;
      const named = /^Test ([a-z0-9-]+\/[a-z0-9-]+) passes\.$/.exec(excerpt);
      const price =
        /^(Fix|Add|Refactor) the price for (\d+) units to (\d+) paise in test ([a-z0-9-]+\/[a-z0-9-]+)\.$/.exec(
          excerpt,
        );
      const detect =
        /^Test ([a-z0-9-]+\/[a-z0-9-]+) detects the old defect for ([A-Za-z]+)\(([\dtruefals, ]+)\) with expected (\d+)\.$/.exec(
          excerpt,
        );
      const policy =
        /^(Fix|Add|Refactor) ([A-Za-z]+)\(([\dtruefals, ]+)\) to return (\d+) in test ([a-z0-9-]+\/[a-z0-9-]+)\.$/.exec(
          excerpt,
        );
      if (!named && !price && !detect && !policy) continue;
      const verb = (price ?? policy)?.[1];
      const type = named
        ? 'named-tests'
        : detect
          ? 'detection'
          : verb === 'Fix'
            ? 'fix'
            : verb === 'Add'
              ? 'feature'
              : 'refactor';
      const fn = price ? 'quantityTotal' : (detect ?? policy)?.[2];
      const args = (price?.[2] ?? (detect ?? policy)?.[3] ?? '')
        .split(', ')
        .map((x) => (x === 'true' ? true : x === 'false' ? false : Number(x)));
      const example = named
        ? null
        : {
            target:
              'src/' +
              (fn === 'quantityTotal' ? 'pricing' : 'policies') +
              '.ts#' +
              fn,
            args,
            expected: Number(price?.[3] ?? (detect ?? policy)?.[4]),
          };
      claims.push({
        source: field,
        start,
        end: start + excerpt.length,
        excerpt,
        type,
        ref: named?.[1] ?? price?.[4] ?? detect?.[1] ?? policy?.[5],
        example,
      });
    }
  }
  if (!claims.length) return { ...source, complete: false, claims: [] };
  const result = reconcile(
    source,
    s.tests.map((t) => t.id),
    { version: 1, claims },
  );
  requireCheck(typeof result !== 'string', 'CLAIM_VALIDATION');
  return result;
}
