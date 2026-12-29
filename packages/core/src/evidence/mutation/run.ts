import { inputs } from '../../git/files.ts';
import { changes } from '../coverage/diff.ts';
import type { Coverage } from '../coverage/contract.ts';
import type { Revisions } from '../../contracts/records.ts';
import type { Limits } from '../../runners/process.ts';
import { inventory, type Group } from './profile.ts';
import { controlRuns, type Trial, type Failure } from './observations.ts';
import { measurement, Mutation, metadata, terminal } from './contract.ts';
import { budget, instrument, trial, type Budget } from './runner.ts';
import { targets } from './engine.ts';

function unavailable(group: Group, failure: Failure) {
  return measurement(
    group,
    [{ group, run: 'original', attempt: 1, failure }],
    [],
  );
}
async function collect(
  group: Group,
  head: Record<string, Buffer>,
  code: Record<string, Buffer>,
  b: Budget,
) {
  const controls: Trial[] = [];
  for (const [i, run] of controlRuns.entries()) {
    const t = await trial(head, code, group, run, 1 + (i % 2), b);
    controls.push(t);
    if ('failure' in t) return measurement(group, controls, []);
  }
  const batches: Trial[][] = [];
  let stop: Failure | undefined;
  for (const id of inventory) {
    if (stop) {
      batches.push([{ group, run: id.id, attempt: 1, failure: stop }]);
      continue;
    }
    const trials: Trial[] = [];
    for (const attempt of [1, 2]) {
      const t = await trial(head, code, group, id, attempt, b);
      trials.push(t);
      if ('failure' in t) {
        if (t.failure === 'budget' || t.failure === 'cancelled')
          stop = t.failure;
        break;
      }
    }
    batches.push(trials);
  }
  return measurement(group, controls, batches);
}
export async function collectMutation(
  repo: string,
  refs: Revisions,
  coverage: Coverage,
  limits: Limits,
  ms: number = metadata.maxMs,
): Promise<Mutation> {
  const b = budget(limits, ms);
  const head = inputs('boundary', true).head;
  const ranges = targets(changes(repo, refs));
  const code = await instrument(head, ranges, b);
  const group = (name: Group) =>
    typeof code === 'string'
      ? unavailable(name, code)
      : collect(name, head, code, b);
  const selected = await group('selected');
  const stop = terminal(selected);
  return Mutation.parse({
    ...metadata,
    head: refs.head,
    mergeBase: refs.mergeBase,
    blob: coverage.selected[0].blob,
    selected,
    wholesale: stop ? unavailable('wholesale', stop) : await group('wholesale'),
  });
}
