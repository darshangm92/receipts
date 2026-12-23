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
});
