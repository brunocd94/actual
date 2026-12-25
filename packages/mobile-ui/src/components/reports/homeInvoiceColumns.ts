import * as monthUtils from '@myfinances/core/shared/months';

import {
  getInvoiceDates,
  getInvoiceMonth,
} from '#components/mobile/transactions/invoiceMonth';

type CardDays = { closing_day: number; due_day: number };

// The due month of the current invoice, seen from `month`: the earliest among
// the invoices open for purchases today, as far ahead as that one is from now.
export function getCurrentDueMonth(
  cards: readonly CardDays[],
  month: string,
  today: string,
) {
  const offsets = cards.map(card => {
    const due = getInvoiceDates(getInvoiceMonth(today, card), card).dueDate;
    return monthUtils.differenceInCalendarMonths(
      due.slice(0, 7),
      monthUtils.getMonth(today),
    );
  });
  return monthUtils.addMonths(month, offsets.length ? Math.min(...offsets) : 0);
}

// Three months in a row around the current one, added up over the cards.
export function getInvoiceColumns(
  invoices: ReadonlyArray<{
    due_date: string;
    remaining_amount: number;
    total_amount: number;
  }>,
  currentMonth: string,
) {
  const column = (
    offset: number,
    field: 'remaining_amount' | 'total_amount',
  ) => {
    const month = monthUtils.addMonths(currentMonth, offset);
    return {
      month,
      total: invoices
        .filter(invoice => invoice.due_date.startsWith(month))
        .reduce((sum, invoice) => sum + invoice[field], 0),
    };
  };

  return {
    // The one before shows what it came to, paid or not.
    past: column(-1, 'total_amount'),
    current: column(0, 'remaining_amount'),
    future: column(1, 'remaining_amount'),
  };
}
