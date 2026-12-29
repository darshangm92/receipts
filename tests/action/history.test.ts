import { expect, it } from 'vitest';
import {
  collect,
  context,
  reassess,
  validate,
} from '../../packages/action/src/report.ts';
import { fixture } from './github-fixture.ts';

it.each([
  [9, 90000, 90000, 'Contradicted', 'base-already-green'],
  [10, 90000, 100000, 'Proven', 'intended-assertion'],
  [11, 99000, 99000, 'Contradicted', 'base-already-green'],
  [9, 42, 90000, 'Unproven', 'unsupported-oracle'],
  [10, 1, 100000, 'Unproven', 'unsupported-oracle'],
  [11, 110000, 99000, 'Unproven', 'unsupported-oracle'],
  [10, 90000, 1, 'Unproven', 'inconsistent-base'],
  [11, 99000, 110000, 'Unproven', 'inconsistent-base'],
] as const)(
  'recomputes historical detection %i expected %i observed %i',
  async (q, expected, base, verdict, reason) => {
    const f = await fixture(q, expected);
    f.pr.title =
      'Test boundary/boundary detects the old defect for quantityTotal(' +
      q +
      ') with expected ' +
      expected +
      '.';
    f.pr.body = 'Test boundary/boundary passes.';
    const ctx = await context(f.api, f.p, { ...f.trigger, pr: f.pr });
    const packet = collect(ctx, (_, test, side) => {
      const actual = side === 'base' ? base : expected;
      return {
        kind: 'assertion',
        call: test.example,
        actual,
        expected,
        outcome: actual === expected ? 'pass' : 'mismatch',
      };
    });
    const result = reassess(ctx, packet);
    expect(result.decisions[0]).toMatchObject({
      verdict,
      reason,
      ruleVersion: '1.1.0',
      status: verdict === 'Unproven' ? 'inconclusive' : 'completed',
      links: ['boundary/boundary'],
      evidenceIds: ['base-1', 'base-2', 'head-1', 'head-2'].map(
        (s) => 'boundary/boundary/' + s,
      ),
    });
    expect(result.decisions[1]).toMatchObject({
      rule: 'named-tests',
      verdict: 'Proven',
    });
    f.setArtifact(packet);
    const { body } = await validate(f.api, f.p, f.trigger);
    expect(body).toContain('| ' + verdict + ' |');
    expect(body).toContain(reason);
    f.pr.title += ' changed';
    await expect(validate(f.api, f.p, f.trigger)).rejects.toThrow(
      'STALE_PAYLOAD',
    );
  },
);
