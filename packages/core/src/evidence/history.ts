import type { Example } from '../claims/explicit.ts';
import { target } from '../contracts/records.ts';
import { pins } from './profile.ts';

// Reviewed inclusive tier in integer paise. The pinned exclusive seed
// differs only at the threshold. Never infer the oracle from head code.
export function tierOperands(quantity: number) {
  if (!Number.isSafeInteger(quantity) || quantity < 1) return;
  const expected = quantity * (quantity < 10 ? 10000 : 9000);
  if (!Number.isSafeInteger(expected)) return;
  return { base: quantity === 10 ? 100000 : expected, expected };
}

export type History =
  | 'unconfirmed-base'
  | 'unsupported-oracle'
  | 'inconsistent-base'
  | 'affected'
  | 'unaffected';
export function history(
  baseDigest: string | undefined,
  example: Example | undefined,
  actual: number | null,
): History {
  if (baseDigest !== pins.base || example?.target !== target)
    return 'unconfirmed-base';
  const operands = tierOperands(example.args[0]);
  if (!operands || operands.expected !== example.expected)
    return 'unsupported-oracle';
  if (actual !== operands.base) return 'inconsistent-base';
  return operands.expected === operands.base ? 'unaffected' : 'affected';
}
