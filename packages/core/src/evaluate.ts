import { randomUUID } from 'node:crypto';
import { Request } from './contracts/records.ts';
import { Receipt } from './contracts/receipt.ts';
import { declaration } from './evidence/profile.ts';
import { compare } from './git/repository.ts';
import { collector } from './runners/vitest.ts';
import type { Limits } from './runners/process.ts';
import { assess } from './rules/regression.ts';
import type { Coverage } from './evidence/coverage/contract.ts';
import type { Mutation } from './evidence/mutation/contract.ts';

export async function evaluate(
  input: unknown,
  limits: Limits = {},
): Promise<Receipt> {
  return evaluateFixture(input, limits, false);
}
export function coverageGap(limits: Limits = {}) {
  return evaluateFixture({ version: 1, scenario: 'boundary' }, limits, true);
}
export function survivingMutant(limits: Limits = {}) {
  return evaluateFixture(
    { version: 1, scenario: 'boundary' },
    limits,
    true,
    true,
  );
}
async function evaluateFixture(
  input: unknown,
  limits: Limits,
  gap: boolean,
  mutate = false,
): Promise<Receipt> {
  const { scenario } = Request.parse(input);
  let coverage: Coverage | 'not run' = 'not run';
  let mutation: Mutation | 'not run' = 'not run';
  const claim = declaration(scenario);
  const { refs, selection, observations } = await compare(
    scenario,
    collector(claim, limits),
    gap
      ? async (repo, refs) => {
          const { collectCoverage } =
            await import('./evidence/coverage/run.ts');
          coverage = await collectCoverage(repo, refs, limits);
          if (mutate) {
            const { collectMutation } =
              await import('./evidence/mutation/run.ts');
            mutation = await collectMutation(repo, refs, coverage, limits);
          }
        }
      : undefined,
  );
  if (limits.signal?.aborted && !mutate) throw new Error('CANCELLED');
  const { check, decision } = assess(
    claim,
    refs,
    observations,
    selection.production.base,
  );
  return Receipt.parse({
    version: 1,
    evaluator: '0.1.0',
    source: 'local-trusted-fixture',
    repository: 'mini-cpq',
    pr: null,
    run: randomUUID(),
    attempt: 1,
    revisions: refs,
    configDigest: selection.config,
    tools: { node: process.versions.node, vitest: '4.1.12' },
    selection,
    extraction: {
      mode: 'explicit',
      status: 'completed',
      version: 1,
      errors: [],
      redactions: 0,
    },
    claims: [claim],
    observations,
    checks: [check],
    decisions: [decision],
    overall: { total: 1, priority: decision.verdict },
    optional: { coverage, mutation },
    reproduce: {
      scenario,
      attemptsPerSide: 2,
      ...(gap ? { demo: mutate ? 'surviving-mutant' : 'coverage-gap' } : {}),
    },
  });
}
