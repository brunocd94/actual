import * as monthUtils from '@myfinances/core/shared/months';
import type { CreditCardEntity } from '@myfinances/core/types/models';

import {
  getInvoiceDates,
  getInvoiceMonth,
} from '#components/mobile/transactions/invoiceMonth';

type InvoiceRange = {
  card_id: string;
  period_start: string;
  closing_date: string;
  due_date: string;
  carried_in?: number;
};

type Card = Pick<
  CreditCardEntity,
  'id' | 'card_account_id' | 'closing_day' | 'due_day'
>;

// The dates of the invoice closing in `month`, listed or still empty.
function getRange(
  card: Card,
  month: string,
  invoices: readonly InvoiceRange[],
): InvoiceRange {
  const { closingDate, dueDate } = getInvoiceDates(month, card);
  const listed = invoices.find(
    invoice => invoice.card_id === card.id && invoice.due_date === dueDate,
  );
  if (listed) {
    return listed;
  }
  const previous = getInvoiceDates(monthUtils.subMonths(month, 1), card);
  return {
    card_id: card.id,
    period_start: monthUtils.addDays(previous.closingDate, 1),
    closing_date: closingDate,
    due_date: dueDate,
  };
}

// The card's list, narrowed to one invoice.
function toPath(card: Card, range: InvoiceRange) {
  const query = new URLSearchParams({
    invoiceStart: range.period_start,
    invoiceEnd: range.closing_date,
    invoiceDue: range.due_date,
  });
  if (range.carried_in) {
    query.set('invoiceCarried', String(range.carried_in));
  }
  return `/accounts/${card.card_account_id}?${query.toString()}`;
}

// The invoice a purchase belongs to: the chosen one, or the one of its date.
export function getPurchaseInvoicePath(
  card: Card,
  { date, invoiceMonth }: { date: string; invoiceMonth?: string | null },
  invoices: readonly InvoiceRange[],
) {
  const month = invoiceMonth || getInvoiceMonth(date, card);
  return toPath(card, getRange(card, month, invoices));
}

// The invoice that is due in `dueMonth`.
export function getDueInvoicePath(
  card: Card,
  dueMonth: string,
  invoices: readonly InvoiceRange[],
) {
  // It closes in the same month or in the one before.
  const month =
    [dueMonth, monthUtils.subMonths(dueMonth, 1)].find(closing =>
      getInvoiceDates(closing, card).dueDate.startsWith(dueMonth),
    ) ?? dueMonth;
  return toPath(card, getRange(card, month, invoices));
}
