// What is still to pay on each card, the largest first.
export function getCardTotals<
  TCard extends { id: string; tombstone?: unknown },
>(
  cards: readonly TCard[],
  invoices: ReadonlyArray<{ card_id: string; remaining_amount: number }>,
) {
  return cards
    .filter(card => !card.tombstone)
    .map(card => ({
      card,
      amount: invoices
        .filter(invoice => invoice.card_id === card.id)
        .reduce((total, invoice) => total + invoice.remaining_amount, 0),
    }))
    .sort((left, right) => right.amount - left.amount);
}
