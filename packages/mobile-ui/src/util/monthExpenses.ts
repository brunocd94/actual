import * as monthUtils from '@myfinances/core/shared/months';

type DueInvoice = {
  card_id: string;
  due_date: string;
  remaining_amount: number;
  projected_amount?: number;
  scheduled_amount?: number;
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
  // What is owed, or what is only expected to be charged.
  field:
    | 'remaining_amount'
    | 'projected_amount'
    | 'scheduled_amount' = 'remaining_amount',
) {
  const start = monthUtils.firstDayOfMonth(month);
  const end = monthUtils.lastDayOfMonth(month);

  return invoices.reduce(
    (sum, invoice) =>
      cardIds.has(invoice.card_id) &&
      invoice.due_date <= end &&
      (month === currentMonth || invoice.due_date >= start)
        ? sum + (invoice[field] ?? 0)
        : sum,
    0,
  );
}

// Purchases of the invoices due in a month that are left out of totals.
export function getExcludedInvoiceAmount(
  invoices: readonly {
    card_id: string;
    due_date: string;
    excluded_amount?: number;
  }[],
  cardIds: ReadonlySet<string>,
  month: string,
) {
  return invoices.reduce(
    (sum, invoice) =>
      cardIds.has(invoice.card_id) &&
      monthUtils.getMonth(invoice.due_date) === month
        ? sum + (invoice.excluded_amount ?? 0)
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
