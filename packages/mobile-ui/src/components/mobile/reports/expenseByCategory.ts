import { isInInvoice } from '@myfinances/core/shared/credit-cards';
import type {
  CategoryEntity,
  CreditCardInvoice,
} from '@myfinances/core/types/models';
import { t } from 'i18next';

export type ExpenseEntry = {
  amount: number;
  category?: string | null;
  payee?: string | null;
};

export type CardPurchase = ExpenseEntry & {
  account: string;
  date: string;
  invoice_month?: string | null;
};

// Splits `total` proportionally to `weights`, keeping every cent.
function distribute(total: number, weights: number[]) {
  const weightSum = weights.reduce((sum, weight) => sum + weight, 0);
  let weightSoFar = 0;
  let assigned = 0;
  return weights.map(weight => {
    weightSoFar += weight;
    const upTo = Math.round((total * weightSoFar) / weightSum);
    const share = upTo - assigned;
    assigned = upTo;
    return share;
  });
}

/**
 * The card expenses of a month by due date, as the home screen counts them:
 * the invoice payments made in the month plus what is still owed on invoices
 * due by its end. Each invoice's part is split by its purchases' categories.
 */
export function buildCardEntriesByDueDate({
  cardAccountIds,
  invoices,
  previousInvoices,
  purchases,
  payments,
  monthEnd,
}: {
  // Card id to card account id, only for the cards the home screen counts.
  cardAccountIds: ReadonlyMap<string, string>;
  invoices: readonly CreditCardInvoice[];
  previousInvoices: readonly CreditCardInvoice[];
  purchases: readonly CardPurchase[];
  payments: number;
  monthEnd: string;
}): ExpenseEntry[] {
  const paidBefore = new Map(
    previousInvoices.map(invoice => [invoice.id, invoice.paid_amount]),
  );
  let pending = 0;
  let excluded = 0;
  const entries = invoices.flatMap(invoice => {
    const account = cardAccountIds.get(invoice.card_id);
    const isDue = invoice.due_date <= monthEnd;
    if (isDue && account) {
      pending += invoice.remaining_amount;
    }
    const owed =
      invoice.paid_amount -
      (paidBefore.get(invoice.id) ?? 0) +
      (isDue ? invoice.remaining_amount : 0);
    // Purchases left out of totals take their part with them.
    const hidden = account
      ? Math.min(Math.max(owed, 0), invoice.excluded_amount ?? 0)
      : 0;
    excluded += hidden;
    const counted = owed - hidden;
    const charges = purchases.filter(
      purchase =>
        purchase.account === account &&
        isInInvoice(purchase, invoice) &&
        purchase.amount < 0,
    );
    if (counted <= 0 || charges.length === 0) {
      return [];
    }
    const shares = distribute(
      counted,
      charges.map(charge => -charge.amount),
    );
    return charges.map((charge, index) => ({
      category: charge.category,
      amount: -shares[index],
    }));
  });

  const total = Math.max(0, payments + pending - excluded);
  const allocated = -entries.reduce((sum, entry) => sum + entry.amount, 0);
  if (allocated > total) {
    // Part of an invoice was covered by earlier credit, not by this month.
    const shares = distribute(
      total,
      entries.map(entry => -entry.amount),
    );
    return entries.map((entry, index) => ({
      ...entry,
      amount: -shares[index],
    }));
  }
  // Payments beyond the purchases, such as an advance, have no category.
  return allocated < total
    ? [...entries, { category: null, amount: allocated - total }]
    : entries;
}

export type ExpenseCategoryTotal = {
  categoryId: string;
  name: string;
  amount: number;
};

export function groupExpenseByCategory(
  transactions: readonly ExpenseEntry[],
  categories: readonly CategoryEntity[],
  transferPayeeIds: ReadonlySet<string>,
) {
  const totals = new Map<string, number>();
  for (const transaction of transactions) {
    if (
      transaction.amount >= 0 ||
      (transaction.payee != null && transferPayeeIds.has(transaction.payee))
    ) {
      continue;
    }
    const categoryId = transaction.category ?? '';
    totals.set(
      categoryId,
      (totals.get(categoryId) ?? 0) + Math.abs(transaction.amount),
    );
  }
  return [...totals.entries()]
    .map(([categoryId, amount]) => ({
      categoryId,
      name:
        categories.find(category => category.id === categoryId)?.name ??
        t('Uncategorized'),
      amount,
    }))
    .sort((left, right) => right.amount - left.amount);
}
