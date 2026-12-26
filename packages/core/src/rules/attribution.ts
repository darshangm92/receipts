import type { Atomic, Example } from '../claims/explicit.ts';
import type { Observation, Outcome } from '../runners/attempts.ts';

export const priorities = [
  'Contradicted',
  'Unproven',
  'Weak',
  'Proven',
] as const;
type Verdict = (typeof priorities)[number];
type Status =
  'completed' | 'inconclusive' | 'unavailable' | 'not applicable' | 'not run';
const next = {
  Proven: 'Keep the bounded example.',
  Weak: 'Complete the missing checks.',
  Unproven: 'Supply a stable direct assertion or review manually.',
  Contradicted: 'Investigate the counterexample.',
};
const usable = (value: Outcome) => value === 'pass' || value === 'mismatch';
const equal = (a: Example | undefined, b: Example) =>
  JSON.stringify(a) === JSON.stringify(b);

function inconsistent(rows: Observation[], side: 'base' | 'head') {
  return (
    rows.some((o) => o[side] === 'flaky') ||
    new Set(
      rows
        .filter((o) => usable(o[side]))
        .map((o) => (side === 'head' ? o.headValue : o.baseValue)),
    ).size > 1
  );
}

export function decide(c: Atomic, observations: Observation[]) {
  const candidates = observations.filter((o) => c.refs.includes(o.id));
  const named = c.type === 'named-tests';
  const needsBase = !named && c.type !== 'feature';
  const required = c.examples.map((e) =>
    candidates.filter((o) => equal(o.site.example, e)),
  );
  const controls = candidates.filter((o) =>
    c.controls.some((e) => equal(o.site.example, e)),
  );
  const rows = named ? candidates : [...required.flat(), ...controls];
  const links = rows.map((o) => o.id);
  function result(
    verdict: Verdict,
    reason: string,
    status: Status = 'completed',
  ) {
    return {
      claimId: c.id,
      rule: c.type,
      ruleVersion: '1.0.0',
      verdict,
      reason,
      status,
      links,
      evidenceIds: rows.flatMap((o) => o.evidenceIds),
      excluded: c.refs.filter((id) => !links.includes(id)),
      nextAction: next[verdict],
    };
  }
  if (c.type === 'unsupported' || c.type === 'documentation')
    return result('Unproven', c.type, 'not applicable');
  if (!rows.length) {
    const reason = candidates.some((o) => o.site.literal !== undefined)
      ? 'vacuous'
      : candidates.length
        ? 'unrelated'
        : 'no-eligible-case';
    return result('Unproven', reason, 'not run');
  }

  if (named) {
    if (rows.some((o) => o.head === 'mismatch'))
      return result('Contradicted', 'named-assertion');
    const passes = rows.filter((o) => o.head === 'pass').length;
    if (passes === c.refs.length) return result('Proven', 'none');
    const failure = rows.find((o) => o.head !== 'pass')?.head ?? 'missing';
    return result(
      passes ? 'Weak' : 'Unproven',
      passes && failure === 'skip' ? 'partial-skip' : failure,
      'inconclusive',
    );
  }

  // Invalidate conflicting evidence per example, retaining independent examples.
  const stable = required.filter(
    (group) =>
      !inconsistent(group, 'head') &&
      (!needsBase || !inconsistent(group, 'base')),
  );
  const direct = stable.flat();
  if (
    (c.type === 'fix' || c.type === 'feature') &&
    direct.some((o) => o.head === 'mismatch')
  )
    return result('Contradicted', 'head-mismatch');
  if (
    c.type === 'refactor' &&
    direct.some(
      (o) => usable(o.head) && usable(o.base) && o.baseValue !== o.headValue,
    )
  )
    return result('Contradicted', 'changed-result');
  if (
    c.type === 'detection' &&
    direct.some((o) => o.defectiveBase && o.base === 'pass')
  )
    return result('Contradicted', 'base-already-green');

  const supports = (o: Observation) => {
    if (o.head !== 'pass') return false;
    switch (c.type) {
      case 'feature':
        return true;
      case 'refactor':
        return o.base === 'pass';
      case 'detection':
        return o.defectiveBase && o.base === 'mismatch';
      default:
        return o.base === 'mismatch';
    }
  };
  const supported = stable.filter((group) => group.some(supports)).length;
  const allReferences =
    c.type !== 'detection' ||
    (direct.length === c.refs.length && direct.every(supports));
  if (supported && supported === required.length && allReferences)
    return result(
      'Proven',
      needsBase && c.type !== 'refactor' ? 'intended-assertion' : 'none',
    );

  const partialControl = c.controls.some((e) => {
    const related = controls.filter((o) => equal(o.site.example, e));
    return (
      !inconsistent(related, 'head') &&
      !inconsistent(related, 'base') &&
      related.some((o) => o.head === 'pass')
    );
  });
  const partial =
    supported > 0 ||
    partialControl ||
    (c.type !== 'detection' && direct.some((o) => o.head === 'pass'));
  const verdict = partial ? 'Weak' : 'Unproven';
  if (stable.length !== required.length)
    return result(verdict, 'flaky', 'inconclusive');
  for (const o of direct) {
    if (!usable(o.head)) return result(verdict, o.head, 'inconclusive');
    if (needsBase && !usable(o.base))
      return result(verdict, o.base, 'unavailable');
  }
  if (
    c.type === 'fix' &&
    rows.some((o) => o.base === 'pass' && o.head === 'pass')
  )
    return result(
      verdict,
      'base-already-green',
      partialControl ? 'inconclusive' : 'completed',
    );
  if (c.type === 'detection' && direct.some((o) => !o.defectiveBase))
    return result(verdict, 'unconfirmed-base', 'unavailable');
  return result(
    verdict,
    partial ? 'partial-scope' : 'insufficient-support',
    'inconclusive',
  );
}

type Decision = ReturnType<typeof decide>;
export function summarize(decisions: Decision[], complete: boolean) {
  const counts = Object.fromEntries(
    priorities.map((v) => [v, decisions.filter((d) => d.verdict === v).length]),
  );
  const priority = priorities.find((v) => counts[v]) ?? null;
  const status = !priority
    ? 'unavailable'
    : !complete || decisions.some((d) => d.status !== 'completed')
      ? 'partial'
      : priority === 'Proven'
        ? 'all evaluated claims supported'
        : 'completed';
  return { total: decisions.length, counts, priority, status };
}
