/** Total in paise for the fixture's fixed 100-rupee unit price. */
export function quantityTotal(quantity: number): number {
  if (!Number.isSafeInteger(quantity) || quantity < 1) {
    throw new RangeError('Expected a positive safe integer quantity.');
  }
  const unitPrice = quantity >= 10 ? 9000 : 10000;
  const total = quantity * unitPrice;
  if (!Number.isSafeInteger(total)) {
    throw new RangeError('Total exceeds safe integer paise.');
  }
  return total;
}
