import { z } from 'zod';
import { isDeepStrictEqual } from 'node:util';
import { realpathSync } from 'node:fs';
import { pins } from './profile.ts';
import { coveragePins } from './coverage/pins.ts';
import { Receipt } from '../contracts/receipt.ts';
import { assessClaims, AssessmentInput } from '../contracts/assessment.ts';
import { regular, digest } from '../git/files.ts';
import type { Event } from '../runners/attempts.ts';

// Only internally consistent, feasible fixture records enter the regression adapter.
export function fromReceipt(input: unknown) {
  const r = Receipt.parse(input);
  return regressionInput(r);
}
function regressionInput(r: Receipt) {
  const [claim] = r.claims;
  const bytes = regular(
    realpathSync.native('.'),
    'fixtures/mini-cpq/scenarios/' + claim.title + '.ts',
  );
  if (digest(bytes) !== r.selection.testSha256) throw new Error('TEST_DRIFT');
  const call = {
    target: claim.target,
    args: [claim.input],
    expected: claim.expected,
  };
  const attempts = (side: 'head' | 'base'): Event[] =>
    r.observations
      .filter((o) => o.revision === side)
      .map((o) => ({
        kind: 'assertion',
        call: { target: o.target, args: [o.input], expected: o.expected },
        expected: o.expected,
        actual: o.actual,
        outcome: o.outcome,
      }));
  return AssessmentInput.parse({
    version: 1,
    declarations: {
      version: 1,
      title: claim.excerpt,
      body: '',
      complete: true,
      claims: [
        {
          id: claim.id,
          type: claim.type,
          source: claim.source,
          start: claim.start,
          end: claim.end,
          excerpt: claim.excerpt,
          refs: [claim.caseId],
          examples: [call],
          controls: [],
        },
      ],
    },
    tests: [
      {
        id: claim.caseId,
        path: claim.path,
        title: claim.title,
        before: null,
        after: bytes.toString('utf8'),
        base: attempts('base'),
        head: attempts('head'),
        baseDigest: r.selection.production.base,
      },
    ],
  });
}

export function stipulated(raw: unknown) {
  const input = AssessmentInput.parse(raw);
  return {
    version: 1,
    source: 'stipulated',
    input,
    assessment: assessClaims(input),
  };
}
// The sole pre-manifest S1 archive was reviewed at 187b672. Its byte pin
// permits replay-only migration without allowing arbitrary untagged reports.
// Revalidate every field under today's contract before rendering anything.
function recordedReceipt(raw: unknown, text: string) {
  if (
    digest(Buffer.from(text)) !==
    '0f4b4b5011a2c393c0f3fba6b6f9f4677763551bcff22d00446dc56f2d2f2e26'
  )
    return Receipt.parse(raw);
  const group = z.looseObject({ measurement: z.looseObject({}) });
  const previous = z
    .looseObject({
      optional: z.looseObject({
        coverage: group.extend({ comparison: group }),
      }),
    })
    .parse(raw);
  const c = previous.optional.coverage;
  Object.assign(c.measurement, { group: 'selected', tests: [pins.boundary] });
  Object.assign(c.comparison.measurement, {
    group: 'broader',
    tests: [pins.boundary, coveragePins.suite],
  });
  return Receipt.parse(previous);
}
export function replay(text: string) {
  if (Buffer.byteLength(text) > 1048576) throw new Error('RECEIPT_TOO_LARGE');
  const raw: unknown = JSON.parse(text);
  if (raw && typeof raw === 'object' && 'input' in raw) {
    const result = stipulated(raw.input);
    if (isDeepStrictEqual(result, raw)) return result;
    // Historical 1.0.0 receipts used the raw runner spelling for a named skip.
    // Validate the entire reconstructed legacy receipt, including all evidence.
    if (
      !result.input.exclusions &&
      result.assessment.decisions.some((d) => d.reason === 'skipped')
    ) {
      const legacy = {
        ...result,
        assessment: {
          ...result.assessment,
          decisions: result.assessment.decisions.map((d) =>
            d.reason === 'skipped'
              ? { ...d, reason: 'skip', ruleVersion: '1.0.0' }
              : d,
          ),
        },
      };
      if (isDeepStrictEqual(legacy, raw)) return legacy;
    }
    throw new Error('ASSESSMENT_DRIFT');
  }
  const receipt = recordedReceipt(raw, text);
  const input = regressionInput(receipt);
  return {
    version: 1,
    source: 'local-trusted-fixture',
    provenance: {
      version: 1,
      kind: 'recorded',
      authenticated: false,
      fresh: false,
    } as const,
    recorded: receipt.optional.coverage,
    mutation: receipt.optional.mutation,
    input,
    assessment: assessClaims(input),
  };
}
