// Written on the payment so the choice stays visible and can be undone.
export const PARTIAL_PAYMENT_TAG = '#fatura-parcial';

export function hasPartialPaymentTag(notes: string | null | undefined) {
  return (notes ?? '').split(/\s+/).includes(PARTIAL_PAYMENT_TAG);
}

export function setPartialPaymentTag(
  notes: string | null | undefined,
  isPartial: boolean,
) {
  const words = (notes ?? '')
    .split(' ')
    .filter(word => word !== PARTIAL_PAYMENT_TAG);
  if (isPartial) {
    words.push(PARTIAL_PAYMENT_TAG);
  }
  return words.join(' ').trim();
}
