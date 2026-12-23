import { expect, it } from 'vitest';
import {
  checkDigest,
  digest,
  validatePartition,
  verifyFreeze,
} from '../scripts/check-labels.ts';

const example = {
  id: 'sample',
  family: 'quantity',
  premise: 'One unit totals 10000.',
  caseRefs: ['sample/one'],
  claims: [{ id: 'sample-1', type: 'feature', text: 'One unit costs 10000.' }],
};
const label = {
  id: 'sample',
  expectations: [
    {
      claim: 'sample-1',
      expected: 'Proven',
      links: ['sample/one'],
      failure: 'none',
      reason: 'Bounded direct observation.',
    },
  ],
};
it(
  'validates the development partition and sealed byte commitment',
  verifyFreeze,
);
it('rejects duplicate scenario IDs', () =>
  expect(() =>
    validatePartition([example, example], [label, label], 2),
  ).toThrow('DUPLICATE_ID'));
it('rejects a label for an absent case reference', () => {
  const altered = {
    ...label,
    expectations: label.expectations.map((e) => ({
      ...e,
      links: ['sample/missing'],
    })),
  };
  expect(() => validatePartition([example], [altered], 1)).toThrow(
    'UNKNOWN_LINK',
  );
});
it('a changed expectation invalidates the frozen digest', () => {
  const parts = [
    Buffer.from('[]'),
    Buffer.from(JSON.stringify(label)),
    Buffer.from('[]'),
    Buffer.from('[]'),
  ];
  const pinned = digest(parts);
  parts[1] = Buffer.from(JSON.stringify(label).replace('Proven', 'Weak'));
  expect(() => checkDigest(parts, pinned)).toThrow('FREEZE_MISMATCH');
  expect(() => checkDigest(parts, digest(parts))).toThrow('FREEZE_MISMATCH');
});
it('rejects foreign and malformed unused references', () => {
  for (const ref of ['other/unused', 'sample/../x', 'sample/'])
    expect(() =>
      validatePartition(
        [{ ...example, caseRefs: [...example.caseRefs, ref] }],
        [label],
        1,
      ),
    ).toThrow('INVALID_REFERENCE');
});
it('checks claim vocabulary, verdicts and evidence obligations', () => {
  const check = (type: string, expected: string, links: string[]) =>
    validatePartition(
      [{ ...example, claims: example.claims.map((x) => ({ ...x, type })) }],
      [
        {
          ...label,
          expectations: label.expectations.map((x) => ({
            ...x,
            expected,
            links,
          })),
        },
      ],
      1,
    );
  expect(() => check('unknown', 'Proven', example.caseRefs)).toThrow(
    'UNKNOWN_CLAIM_TYPE',
  );
  expect(() => check('feature', 'invalid', example.caseRefs)).toThrow(
    'UNKNOWN_LABEL',
  );
  for (const expected of ['Proven', 'Contradicted', 'Weak'])
    expect(() => check('feature', expected, [])).toThrow('MISSING_LINK');
  for (const type of ['documentation', 'unsupported', 'fix'])
    expect(check(type, 'Unproven', []).size).toBe(1);
  expect(() => check('documentation', 'Proven', example.caseRefs)).toThrow(
    'UNSUPPORTED_MAPPING',
  );
});
it('flags normalized copies even with fresh identifiers', () => {
  const other = {
    ...example,
    id: 'second',
    premise: '  ONE  unit totals 10000.',
    claims: example.claims.map((x) => ({ ...x, id: 'second-1' })),
    caseRefs: ['second/one'],
  };
  const answer = {
    id: other.id,
    expectations: label.expectations.map((x) => ({
      ...x,
      claim: 'second-1',
      links: other.caseRefs,
    })),
  };
  expect(() => validatePartition([example, other], [label, answer], 2)).toThrow(
    'DUPLICATE_CONTENT',
  );
});
