import {
  Claim,
  selected,
  target,
  type Scenario,
} from '../contracts/records.ts';

export const pins = {
  base: '94de3493a3e99058d8ecccc38fa12dfb7e317839541d266701cd7c0fe02638ae',
  head: 'ac4f1f5559e7f55580ac258aa8398644011386f9a7456b6a7c009269edd2a163',
  boundary: '018ac182b2fb6c16eb95e6a218dec0cd6a15a3252dc911cd03b85491523400c7',
  'already-green':
    '63603d61efd73b7eed750aa67c528a3ae1d36113c8a46577d5548ea012af39ce',
  config: 'a8779d684e0166234916a0d3be5c8cc0ed39d1eb75844055b898c3b8a34c50b8',
  manifest: '5482f8e0191f1055d93d0053dd307ffe4027b45cb902fef6537d0232b175289b',
  lockfile: '54576dcb2496211e1e1581c856a26ea6ed2b9bc427875e40de83d26d249bcabe',
} as const;

// Public fixture declarations only. No base outcomes or benchmark labels.
export function declaration(title: Scenario): Claim {
  const example =
    title === 'boundary'
      ? {
          type: 'fix',
          input: 10,
          expected: 90000,
          caseId: 'boundary/ten',
          excerpt: 'The inclusive ten-unit tier now totals 90000 paise.',
        }
      : {
          type: 'detection',
          input: 11,
          expected: 99000,
          caseId: 'already-green/eleven',
          excerpt: 'The eleven-unit test detects the old tier defect.',
        };
  return Claim.parse({
    version: 1,
    id: title + '-1',
    source: 'title',
    ...example,
    start: 0,
    end: example.excerpt.length,
    testable: true,
    target,
    title,
    path: selected,
    requires: ['regression'],
    extraction: 'explicit',
  });
}
