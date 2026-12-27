import { expect, it } from 'vitest';
import { quantityTotal } from '../src/pricing.ts';

it('boundary', () => {
  expect(quantityTotal(10)).toBe(90000);
});
