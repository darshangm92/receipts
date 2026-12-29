import { ancestry } from '../../packages/action/src/ancestry.ts';
import { it, expect } from 'vitest';
import { fixture } from './github-fixture.ts';
import {
  context,
  publish,
  validate,
} from '../../packages/action/src/report.ts';
const tip = '1'.repeat(40),
  head = '2'.repeat(40),
  left = '3'.repeat(40),
  right = '4'.repeat(40),
  root = '5'.repeat(40);
const compare = 'compare/' + tip + '...' + head;
function commit(sha: string, ...parents: string[]) {
  return { sha, tree: { sha }, parents: parents.map((sha) => ({ sha })) };
}
it.each([false, true])(
  'rejects either criss-cross answer before evaluation and publication, reversed=%s',
  async (reverse) => {
    const f = await fixture();
    const parents = reverse ? [right, left] : [left, right];
    for (const row of [
      commit(head, ...parents),
      commit(tip, ...parents.reverse()),
      commit(left, root),
      commit(right, root),
      commit(root),
    ])
      f.routes.set('git/commits/' + row.sha, row);
    f.routes.set(compare, {
      base_commit: { sha: tip },
      merge_base_commit: { sha: reverse ? right : left },
    });
    f.routes.set('git/trees/' + right + '?recursive=1', {
      sha: right,
      truncated: false,
      tree: [f.workflow],
    });
    await expect(
      context(f.api, f.p, { ...f.trigger, pr: f.pr }),
    ).rejects.toThrow('AMBIGUOUS_ANCESTRY');
    await expect(validate(f.api, f.p, f.trigger)).rejects.toThrow(
      'AMBIGUOUS_ANCESTRY',
    );
    await expect(publish(f.api, f.p, f.trigger)).rejects.toThrow(
      'AMBIGUOUS_ANCESTRY',
    );
    expect(f.writes).toEqual([]);
  },
);
it.each(['linear', 'divergent', 'redundant'] as const)(
  'preserves %s ancestry',
  async (kind) => {
    const f = await fixture();
    const merge = kind === 'linear' ? tip : left;
    if (kind === 'linear') {
      f.routes.set(compare, {
        base_commit: { sha: tip },
        merge_base_commit: { sha: tip },
      });
      f.routes.set('git/commits/' + head, commit(head, right));
      f.routes.set('git/commits/' + right, commit(right, tip));
    }
    if (kind === 'redundant') {
      for (const row of [
        commit(head, left, root),
        commit(tip, root, left),
        commit(left, root),
        commit(root),
      ])
        f.routes.set('git/commits/' + row.sha, row);
    }
    expect((await context(f.api, f.p, f.trigger)).identity).toMatchObject({
      head,
      base: tip,
      mergeBase: merge,
    });
  },
);
it.each([
  'missing',
  'wrong-id',
  'duplicate',
  'cycle',
  'cycle-at-cut',
  'truncated',
  'malformed',
  'disconnected',
  'non-best',
  'too-many',
  'limit',
  'rate',
  'timeout',
  'tree',
])('fails closed on %s graph', async (kind) => {
  const f = await fixture();
  const path = 'git/commits/' + head;
  switch (kind) {
    case 'missing':
      f.routes.delete(path);
      break;
    case 'wrong-id':
      f.routes.set(path, commit(tip, left));
      break;
    case 'duplicate':
      f.routes.set(path, commit(head, left, left));
      break;
    case 'cycle':
      f.routes.set(path, commit(head, right, left));
      f.routes.set('git/commits/' + right, commit(right, head));
      break;
    case 'cycle-at-cut':
      f.routes.set('git/commits/' + left, commit(left, head));
      break;
    case 'truncated':
      f.routes.set(path, { ...commit(head, left), truncated: true });
      break;
    case 'malformed':
      f.routes.set(path, commit(head, '../malformed'));
      break;
    case 'disconnected':
      f.routes.set(path, commit(head));
      break;
    case 'non-best':
      f.routes.set(path, commit(head, tip));
      break;
    case 'too-many':
      f.routes.set(
        path,
        commit(
          head,
          ...Array.from({ length: 17 }, (_, i) =>
            i.toString(16).padStart(40, '0'),
          ),
        ),
      );
      break;
    case 'limit': {
      let id = head;
      for (let i = 0; i < 70; i++) {
        const next = i.toString(16).padStart(40, '0');
        f.routes.set('git/commits/' + id, commit(id, next));
        id = next;
      }
      f.routes.set('git/commits/' + id, commit(id, left));
      break;
    }
    case 'rate':
    case 'timeout': {
      const read = f.api.read;
      f.api.read = async (p) => {
        if (p === path) throw new Error(kind);
        return read(p);
      };
      break;
    }
    case 'tree':
      f.routes.set(path, { ...commit(head, left), tree: { sha: right } });
  }
  await expect(publish(f.api, f.p, f.trigger)).rejects.toThrow();
  expect(f.writes).toEqual([]);
});

it('honors cancellation during a parent read and stops before any tree', async () => {
  const f = await fixture();
  const controller = new AbortController();
  const read = f.api.read;
  const paths: string[] = [];
  f.api.read = async (path, signal) => {
    paths.push(path);
    expect(signal).toBe(controller.signal);
    if (path.startsWith('git/commits/')) controller.abort();
    return read(path);
  };
  await expect(
    ancestry(f.api, tip, head, controller.signal),
  ).rejects.toMatchObject({ name: 'AbortError' });
  expect(paths).toHaveLength(2);
});
it.each(['graph', 'base', 'head', 'source'])(
  'rechecks %s after validation before writing',
  async (kind) => {
    const f = await fixture();
    const read = f.api.read;
    let publishing = false;
    f.api.read = async (path) => {
      const value = await read(path);
      if (path.startsWith('issues/')) publishing = true;
      if (publishing && path === 'git/commits/' + head) {
        if (kind === 'graph') return commit(head);
        if (kind === 'base') f.pr.base.sha = root;
        if (kind === 'head') f.pr.head.sha = root;
        if (kind === 'source') f.pr.body = 'new claim';
      }
      return value;
    };
    await expect(publish(f.api, f.p, f.trigger)).rejects.toThrow();
    expect(f.writes).toEqual([]);
  },
);
