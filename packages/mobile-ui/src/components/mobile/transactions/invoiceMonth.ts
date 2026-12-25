import * as monthUtils from '@myfinances/core/shared/months';

import { getPurchaseInvoiceDates } from './installments';

type CardDays = { closing_day: number; due_day: number };

// Invoices are identified by the month they close in.
export function getInvoiceMonth(date: string, card: CardDays) {
  return getPurchaseInvoiceDates(
    date,
    card.closing_day,
    card.due_day,
  ).closingDate.slice(0, 7);
}

export function getInvoiceTiming(
  month: string,
  card: CardDays,
  today: string = monthUtils.currentDay(),
): 'past' | 'current' | 'future' {
  const open = getInvoiceMonth(today, card);
  return month === open ? 'current' : month < open ? 'past' : 'future';
}

export function getInvoiceDates(month: string, card: CardDays) {
  return getPurchaseInvoiceDates(`${month}-01`, card.closing_day, card.due_day);
}

// A new purchase goes to the invoice that is open now, or to the one of its
// date when it is dated further ahead.
export function getDefaultInvoiceMonth(
  date: string,
  card: CardDays,
  today: string = monthUtils.currentDay(),
) {
  const open = getInvoiceMonth(today, card);
  const ofDate = getInvoiceMonth(date, card);
  return ofDate > open ? ofDate : open;
}

// What is stored: nothing when the date already puts it in that invoice.
export function toStoredInvoiceMonth(
  month: string,
  date: string,
  card: CardDays,
) {
  return month === getInvoiceMonth(date, card) ? null : month;
}

export function getInvoiceMonthOptions(
  selected: string,
  card: CardDays,
  date: string,
  today: string = monthUtils.currentDay(),
) {
  const open = getInvoiceMonth(today, card);
  // An old purchase can still be put back in the invoice of its date.
  const first = [
    monthUtils.subMonths(open, 2),
    selected,
    getInvoiceMonth(date, card),
  ].sort()[0];
  const last = monthUtils.addMonths(selected > open ? selected : open, 12);
  return monthUtils.rangeInclusive(first, last);
}
