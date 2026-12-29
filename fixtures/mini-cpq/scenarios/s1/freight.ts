// Shipping is quoted separately from the item total.
export function freight(quantity: number): number {
  return quantity >= 50 ? 0 : 5000;
}
