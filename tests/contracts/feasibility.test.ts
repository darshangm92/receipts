import { readFileSync } from 'node:fs';
import { it, expect } from 'vitest';
import {
  parseReceipt,
  Receipt,
} from '../../packages/core/src/contracts/receipt.ts';
import { assess } from '../../packages/core/src/rules/regression.ts';
import {
  fromReceipt,
  replay,
} from '../../packages/core/src/evidence/replay.ts';
import { markdown } from '../../packages/core/src/render/markdown.ts';

function source(path: string) {
  return parseReceipt(
    readFileSync('evidence/' + path + '/receipt.json', 'utf8'),
  );
}
function reject(r: Receipt) {
  expect(Receipt.safeParse(r).success).toBe(false);
  expect(() => fromReceipt(r)).toThrow();
  expect(() => markdown(r)).toThrow();
  expect(() => replay(JSON.stringify(r))).toThrow();
}
it.each(['p3/boundary', 'p3/already-green', 's1', 's2'])(
  'checks both attempts on either side even with matching decisions for %s',
  (path) => {
    for (const sides of [['base'], ['head'], ['base', 'head']]) {
      const r = source(path);
      for (const o of r.observations)
        if (sides.includes(o.revision))
          Object.assign(o, {
            actual: 110000,
            outcome: 'mismatch',
            failure: 'assertion',
          });
      const { decision, check } = assess(
        r.claims[0],
        r.revisions,
        r.observations,
        r.selection.production.base,
      );
      r.decisions = [decision];
      r.checks = [check];
      r.overall.priority = decision.verdict;
      reject(r);
    }
  },
);
it('rejects the original eleven-unit coordinated false proof independently of rule output', () => {
  const r = source('p3/already-green');
  for (const o of r.observations.slice(0, 2))
    Object.assign(o, {
      actual: 110000,
      outcome: 'mismatch',
      failure: 'assertion',
    });
  const boundary = source('p3/boundary');
  Object.assign(r.decisions[0], boundary.decisions[0], {
    claimId: r.claims[0].id,
  });
  r.checks[0].reason = r.decisions[0].rationale;
  r.overall.priority = 'Proven';
  reject(r);
});
it.each([
  'expected',
  'reference',
  'case',
  'production',
  'test',
  'revision',
  'links',
  'reason',
  'priority',
  'coverage',
  'mutation',
])('rejects substituted %s evidence', (field) => {
  const r = source('p3/boundary');
  const claim = r.claims[0];
  switch (field) {
    case 'expected':
      claim.expected = 1;
      for (const o of r.observations) {
        o.expected = 1;
        if (o.revision === 'head') o.actual = 1;
      }
      break;
    case 'case':
      claim.caseId = 'wrong/case';
      for (const o of r.observations) o.caseId = claim.caseId;
      break;
    case 'reference':
      claim.id = r.checks[0].claimIds[0] = r.decisions[0].claimId = 'wrong';
      break;
    case 'production':
      r.selection.production.base = r.selection.production.head;
      break;
    case 'test':
      r.selection.testSha256 = source('p3/already-green').selection.testSha256;
      break;
    case 'revision':
      r.revisions.baseTip = r.revisions.mergeBase = r.revisions.head;
      for (const o of r.observations) o.commit = r.revisions.head;
      break;
    case 'links':
      r.decisions[0].evidenceIds = r.checks[0].evidenceIds = ['head-1'];
      break;
    case 'reason':
      r.decisions[0].rationale = r.checks[0].reason = 'head-mismatch';
      break;
    case 'priority':
      r.overall.priority = 'Weak';
      break;
    case 'coverage':
      r.optional.coverage = source('s1').optional.coverage;
      r.reproduce.demo = 'coverage-gap';
      break;
    case 'mutation':
      r.optional = source('s2').optional;
      r.reproduce.demo = 'surviving-mutant';
  }
  reject(r);
});
it('does not authenticate a consistent replacement run or generated revision IDs', () => {
  const r = source('p3/boundary');
  r.revisions.head = 'b'.repeat(40);
  for (const o of r.observations)
    if (o.revision === 'head') o.commit = r.revisions.head;
  expect(replay(JSON.stringify(r))).toMatchObject({
    provenance: {
      version: 1,
      kind: 'recorded',
      authenticated: false,
      fresh: false,
    },
  });
  expect(markdown(r)).toContain('producer not authenticated');
});
