import { z } from 'zod';
import { sha } from '../../core/src/contracts/records.ts';
import { requireCheck } from './archive.ts';
import type { Api } from './github.ts';

const ref = z.object({ sha });
const comparison = z.object({ base_commit: ref, merge_base_commit: ref });
const commit = z.object({
  sha,
  tree: ref,
  truncated: z.literal(false).optional(),
  parents: z.array(ref).max(16),
});
type Commit = z.infer<typeof commit>;

// A compare result supplies a candidate, never a uniqueness certificate.
// The repository-scoped Git commit API supplies complete, immutable parent lists.
export async function ancestry(
  api: Api,
  base: string,
  head: string,
  signal = AbortSignal.timeout(60000),
) {
  sha.parse(base);
  sha.parse(head);
  signal.throwIfAborted();
  const result = comparison.parse(
    await api.read('compare/' + base + '...' + head, signal),
  );
  requireCheck(result.base_commit.sha === base, 'COMPARE_BASE');
  const candidate = result.merge_base_commit.sha;
  const graph = new Map<string, Commit>();
  async function load(id: string) {
    signal.throwIfAborted();
    const previous = graph.get(id);
    if (previous) return previous;
    requireCheck(graph.size < 64, 'ANCESTRY_LIMIT');
    const row = commit.parse(await api.read('git/commits/' + id, signal));
    signal.throwIfAborted();
    requireCheck(
      row.sha === id &&
        new Set(row.parents.map((p) => p.sha)).size === row.parents.length,
      'ANCESTRY_METADATA',
    );
    graph.set(id, row);
    return row;
  }

  // Everything beyond the cut is dominated by candidate. Walk every other
  // path from each tip, including side branches that can bypass the cut.
  async function above(tip: string) {
    const seen = new Set([tip]);
    for (const id of seen) {
      const row = await load(id);
      if (id !== candidate)
        for (const parent of row.parents) seen.add(parent.sha);
    }
    requireCheck(seen.has(candidate), 'DISCONNECTED_ANCESTRY');
    return seen;
  }
  const left = await above(base),
    right = await above(head);
  const extra = new Set(
    [...left].filter((id) => id !== candidate && right.has(id)),
  );
  // A shared bypass is harmless only if it reaches an older ancestor.
  const older = new Set([candidate]);
  for (const id of older) {
    if (!extra.size) break;
    for (const parent of (await load(id)).parents) {
      extra.delete(parent.sha);
      older.add(parent.sha);
    }
  }
  requireCheck(!extra.size, 'AMBIGUOUS_ANCESTRY');
  const visiting = new Set<string>(),
    done = new Set<string>();
  function check(id: string) {
    if (done.has(id)) return;
    requireCheck(!visiting.has(id), 'CYCLIC_ANCESTRY');
    visiting.add(id);
    for (const parent of graph.get(id)?.parents ?? []) check(parent.sha);
    visiting.delete(id);
    done.add(id);
  }
  check(base);
  check(head);
  return {
    mergeBase: candidate,
    baseTree: (await load(candidate)).tree.sha,
    headTree: (await load(head)).tree.sha,
    tipTree: (await load(base)).tree.sha,
  };
}
