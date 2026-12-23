import { randomUUID } from 'node:crypto';
import { Request } from './contracts/records.ts';
import { Receipt } from './contracts/receipt.ts';
import { declaration } from './evidence/profile.ts';
import { compare } from './git/repository.ts';
import { collector } from './runners/vitest.ts';
import type { Limits } from './runners/process.ts';
import { assess } from './rules/regression.ts';

export async function evaluate(
  input: unknown,
  limits: Limits = {},
): Promise<Receipt> {
  const { scenario } = Request.parse(input);
  const claim = declaration(scenario);
  const { refs, selection, observations } = await compare(
    scenario,
    collector(claim, limits),
  );
  if (limits.signal?.aborted) throw new Error('CANCELLED');
  const { check, decision } = assess(claim, refs, observations);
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
    optional: { coverage: 'not run', mutation: 'not run' },
    reproduce: { scenario, attemptsPerSide: 2 },
  });
}
