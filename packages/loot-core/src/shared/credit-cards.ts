// Whether a purchase belongs to an invoice: by the chosen invoice month, or by
// its date when none was chosen.
export function isInInvoice(
  transaction: { date: string; invoice_month?: string | null },
  invoice: { period_start: string; closing_date: string },
) {
  return transaction.invoice_month
    ? invoice.closing_date.startsWith(transaction.invoice_month)
    : transaction.date >= invoice.period_start &&
        transaction.date <= invoice.closing_date;
}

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
