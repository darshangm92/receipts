import { expect, it } from 'vitest';
import {
  bundleDiscount,
  combinedTotal,
  roundedTotal,
} from '../src/policies.ts';

it.each([
  [false, false, 0],
  [true, false, 0],
  [false, true, 0],
  [true, true, 200],
] as const)(
  'requires both selections (%s, %s)',
  (parent, accessory, amount) => {
    expect(bundleDiscount(parent, accessory)).toBe(amount);
  },
);
it.each([
  [100000, 85500],
  [0, 0],
  [5, 4],
  [100, 86],
  [1, 1],
] as const)('compounds both rates before rounding %i', (value, total) => {
  expect(combinedTotal(value)).toBe(total);
});
it.each([
  [3, 5, 14],
  [1, 5, 5],
  [1, 6, 5],
  [1, 4, 4],
  [10, 0, 0],
  [2, 5, 9],
] as const)(
  'rounds the line once for %i units of %i',
  (units, price, total) => {
    expect(roundedTotal(units, price)).toBe(total);
  },
);
it.each([-1, 0.5, Infinity, NaN, Number.MAX_SAFE_INTEGER + 1])(
  'rejects invalid amounts and units %s',
  (n) => {
    expect(() => combinedTotal(n)).toThrow(RangeError);
    expect(() => roundedTotal(n, 5)).toThrow(RangeError);
    expect(() => roundedTotal(3, n)).toThrow(RangeError);
  },
);
it('rejects empty and overflowing lines and preserves exact large values', () => {
  expect(() => roundedTotal(0, 1)).toThrow(RangeError);
  expect(() => roundedTotal(2, Number.MAX_SAFE_INTEGER)).toThrow(RangeError);
  expect(roundedTotal(1, Number.MAX_SAFE_INTEGER)).toBe(8106479329266892);
});
