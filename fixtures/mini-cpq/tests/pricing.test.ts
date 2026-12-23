import { expect, it } from 'vitest';
import { quantityTotal } from '../src/pricing.ts';

it.each([
  [1, 10000],
  [1000799917193, 9007199254737000],
  [9, 90000],
  [10, 90000],
  [11, 99000],
] as const)('prices %i units in paise', (quantity, expected) => {
  expect(quantityTotal(quantity)).toBe(expected);
});
it.each([
  0,
  1000799917194,
  -1,
  1.5,
  NaN,
  Infinity,
  Number.MAX_SAFE_INTEGER,
  Number.MAX_SAFE_INTEGER + 1,
])('rejects invalid or overflowing quantity %s', (quantity) => {
  expect(() => quantityTotal(quantity)).toThrow(RangeError);
});
