/** Fixed accessory price of 2,000 paise, discounted by ten percent. */
export function bundleDiscount(parent: boolean, accessory: boolean): number {
  return parent && accessory ? 200 : 0;
}

function integer(value: number, minimum = 0) {
  if (!Number.isSafeInteger(value) || value < minimum)
    throw new RangeError('Invalid pricing input.');
  return BigInt(value);
}

// All amounts are nonnegative. Keep intermediate fractions exact.
function halfUp(numerator: bigint, denominator: bigint) {
  const amount = Number((numerator + denominator / 2n) / denominator);
  if (!Number.isSafeInteger(amount)) throw new RangeError('Unsafe total.');
  return amount;
}

export function combinedTotal(subtotal: number): number {
  return halfUp(integer(subtotal) * 90n * 95n, 10000n);
}

export function roundedTotal(units: number, price: number): number {
  return halfUp(integer(units, 1) * integer(price) * 90n, 100n);
}
