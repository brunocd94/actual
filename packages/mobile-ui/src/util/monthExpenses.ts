import * as monthUtils from '@actual-app/core/shared/months';

type DueInvoice = {
  card_id: string;
  due_date: string;
  remaining_amount: number;
};

/**
 * What is still owed on the invoices due in a month. Invoices left unpaid from
 * earlier months only count in the current one, so that no debt is added to
 * two months.
 */
export function getDueInvoiceAmount(
  invoices: readonly DueInvoice[],
  cardIds: ReadonlySet<string>,
  month: string,
  currentMonth: string = monthUtils.currentMonth(),
) {
  const start = monthUtils.firstDayOfMonth(month);
  const end = monthUtils.lastDayOfMonth(month);

  return invoices.reduce(
    (sum, invoice) =>
      cardIds.has(invoice.card_id) &&
      invoice.due_date <= end &&
      (month === currentMonth || invoice.due_date >= start)
        ? sum + invoice.remaining_amount
        : sum,
    0,
  );
}

// Cards paid from an account inside the budget.
export function getCountedCardIds(
  cards: readonly { id: string; account_id?: string | null }[],
  accounts: readonly { id: string; offbudget?: 0 | 1 | boolean }[],
) {
  return new Set(
    cards
      .filter(card => {
        const account = accounts.find(item => item.id === card.account_id);
        return account && !account.offbudget;
      })
      .map(card => card.id),
  );
}
