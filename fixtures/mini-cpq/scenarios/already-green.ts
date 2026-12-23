import { expect, it } from 'vitest';
import { quantityTotal } from '../src/pricing.ts';

it('already-green', () => {
  expect(quantityTotal(11)).toBe(99000);
});
