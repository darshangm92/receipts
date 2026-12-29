import { operation, type Atomic, type Example } from '../claims/explicit.ts';
import type { Observation, Outcome } from '../runners/attempts.ts';
import type { Exclusion } from '../contracts/assessment.ts';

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

// Different error outcomes can be flaky without observing any conflicting return.
const variableReturn = (o: Observation, side: 'base' | 'head') =>
  o[side] === 'flaky' && o.variedReturns[side];

function inconsistent(rows: Observation[], side: 'base' | 'head') {
  return (
    rows.some((o) => variableReturn(o, side)) ||
    new Set(
      rows
        .filter((o) => usable(o[side]))
        .map((o) => (side === 'head' ? o.headValue : o.baseValue)),
    ).size > 1
  );
}

export function decide(
  c: Atomic,
  observations: Observation[],
  exclusion?: Exclusion,
) {
  const candidates = observations.filter((o) => c.refs.includes(o.id));
  const named = c.type === 'named-tests';
  const needsBase = !named && c.type !== 'feature';
  function group(example: Example) {
    const key = operation(example);
    const peers = observations.filter(
      (o) => o.site.example && operation(o.site.example) === key,
    );
    const oracle = (o: Observation) =>
      o.site.example?.expected === example.expected;
    const referenced = peers.filter(
      (o) =>
        c.refs.includes(o.id) &&
        (oracle(o) || usable(o.head) || usable(o.base)),
    );
    const headConflict = inconsistent(peers, 'head');
    const baseConflict = needsBase && inconsistent(peers, 'base');
    const conflicts = referenced.length
      ? peers.filter(
          (o) =>
            (headConflict && (usable(o.head) || variableReturn(o, 'head'))) ||
            (baseConflict && (usable(o.base) || variableReturn(o, 'base'))),
        )
      : [];
    return {
      example,
      referenced,
      exact: referenced.filter(oracle),
      headConflict,
      baseConflict,
      conflicts,
    };
  }
  const required = c.examples.map(group);
  const controls = c.controls.map(group);
  const rows = named
    ? candidates
    : [
        ...new Set(
          [...required, ...controls].flatMap((g) => [
            ...g.referenced,
            ...g.conflicts,
          ]),
        ),
      ];
  const links = rows.map((o) => o.id);
  function result(
    verdict: Verdict,
    reason: string,
    status: Status = 'completed',
  ) {
    return {
      claimId: c.id,
      rule: c.type,
      ruleVersion: c.type === 'detection' ? '1.1.0' : '1.0.0',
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
    if (exclusion) {
      const stale = exclusion.kind === 'stale';
      // The case identity survives rejection of stale observations. No stale
      // attempt participates in this decision or its evidence IDs.
      return {
        ...result(
          'Unproven',
          stale ? 'stale-evidence' : 'ambiguous-id',
          'not run',
        ),
        ruleVersion: c.type === 'detection' ? '1.1.0' : '1.0.1',
        links: stale ? exclusion.caseIds : [],
      };
    }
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
    if (!passes && failure === 'skip')
      return {
        ...result('Unproven', 'skipped', 'inconclusive'),
        ruleVersion: '1.0.1',
      };
    return result(
      passes ? 'Weak' : 'Unproven',
      passes && failure === 'skip' ? 'partial-skip' : failure,
      'inconclusive',
    );
  }

  // A head counterexample needs only a reliable head. Historical proof compares both revisions.
  if (
    (c.type === 'fix' || c.type === 'feature') &&
    required.some(
      (g) =>
        !g.headConflict &&
        g.referenced.some(
          (o) => usable(o.head) && o.headValue !== g.example.expected,
        ),
    )
  )
    return result('Contradicted', 'head-mismatch');

  const stable = required.filter((g) => !g.headConflict && !g.baseConflict);
  const direct = stable.flatMap((g) => g.exact);
  if (
    c.type === 'refactor' &&
    stable.some((g) =>
      g.referenced.some(
        (o) => usable(o.head) && usable(o.base) && o.baseValue !== o.headValue,
      ),
    )
  )
    return result('Contradicted', 'changed-result');
  if (
    c.type === 'detection' &&
    direct.some((o) => o.history === 'unaffected' && o.base === 'pass')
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
        return o.history === 'affected' && o.base === 'mismatch';
      default:
        return o.base === 'mismatch';
    }
  };
  const supported = stable.filter((group) => group.exact.some(supports)).length;
  const allReferences =
    c.type !== 'detection' ||
    (direct.length === c.refs.length && direct.every(supports));
  const controlConflict = controls.some((g) => g.conflicts.length > 0);
  if (supported && supported === required.length && allReferences)
    return result(
      'Proven',
      controlConflict
        ? 'conflicting-control'
        : needsBase && c.type !== 'refactor'
          ? 'intended-assertion'
          : 'none',
      controlConflict ? 'inconclusive' : 'completed',
    );

  const partialControl = controls.some(
    (g) =>
      !g.headConflict &&
      !g.baseConflict &&
      g.exact.some((o) => o.head === 'pass'),
  );
  const partial =
    supported > 0 ||
    partialControl ||
    (c.type !== 'detection' && direct.some((o) => o.head === 'pass'));
  const verdict = partial ? 'Weak' : 'Unproven';
  if ([...required, ...controls].some((g) => g.conflicts.length))
    return result(
      verdict,
      [...required, ...controls].some((g) => g.conflicts.length > 1)
        ? 'conflicting-results'
        : 'flaky',
      'inconclusive',
    );
  for (const o of stable.flatMap((g) => g.referenced)) {
    if (!usable(o.head)) return result(verdict, o.head, 'inconclusive');
    if (needsBase && !usable(o.base))
      return result(verdict, o.base, 'unavailable');
  }
  if (
    c.type === 'fix' &&
    [...direct, ...controls.flatMap((g) => g.exact)].some(
      (o) => o.base === 'pass' && o.head === 'pass',
    )
  )
    return result(
      verdict,
      'base-already-green',
      partialControl ? 'inconclusive' : 'completed',
    );
  if (c.type === 'detection') {
    for (const reason of [
      'unconfirmed-base',
      'unsupported-oracle',
      'inconsistent-base',
    ] as const)
      if (direct.some((o) => o.history === reason))
        return result(
          verdict,
          reason,
          reason === 'unconfirmed-base' ? 'unavailable' : 'inconclusive',
        );
  }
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
