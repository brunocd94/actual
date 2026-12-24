import type { CreditCardInvoice } from '@actual-app/core/types/models';
import { describe, expect, it } from 'vitest';

import { buildCardEntriesByDueDate } from './expenseByCategory';

function invoice(
  values: Partial<CreditCardInvoice> & { id: string },
): CreditCardInvoice {
  return {
    card_id: 'card',
    period_start: '2016-12-11',
    closing_date: '2017-01-10',
    due_date: '2017-01-20',
    total_amount: 0,
    paid_amount: 0,
    remaining_amount: 0,
    ...values,
  };
}

const purchases = [
  { account: 'card-account', date: '2016-12-20', amount: -600, category: 'a' },
  { account: 'card-account', date: '2017-01-05', amount: -400, category: 'b' },
  // Belongs to the invoice due next month.
  { account: 'card-account', date: '2017-01-15', amount: -900, category: 'c' },
];

function build(
  values: Partial<Parameters<typeof buildCardEntriesByDueDate>[0]>,
) {
  return buildCardEntriesByDueDate({
    cardAccountIds: new Map([['card', 'card-account']]),
    invoices: [],
    previousInvoices: [],
    purchases,
    payments: 0,
    monthEnd: '2017-01-31',
    ...values,
  });
}

describe('buildCardEntriesByDueDate', () => {
  it('counts only the invoices due by the end of the month', () => {
    expect(
      build({
        invoices: [
          invoice({ id: 'due', total_amount: 1000, remaining_amount: 1000 }),
          invoice({
            id: 'next',
            period_start: '2017-01-11',
            closing_date: '2017-02-10',
            due_date: '2017-02-20',
            total_amount: 900,
            remaining_amount: 900,
          }),
        ],
      }),
    ).toEqual([
      { category: 'a', amount: -600 },
      { category: 'b', amount: -400 },
    ]);
  });

  it('splits a paid and a pending part by category', () => {
    expect(
      build({
        payments: 500,
        invoices: [
          invoice({
            id: 'due',
            total_amount: 1000,
            paid_amount: 500,
            remaining_amount: 500,
          }),
        ],
      }),
    ).toEqual([
      { category: 'a', amount: -600 },
      { category: 'b', amount: -400 },
    ]);
  });

  it('leaves out what was paid in an earlier month', () => {
    const paid = invoice({ id: 'due', total_amount: 1000, paid_amount: 1000 });
    expect(build({ invoices: [paid], previousInvoices: [paid] })).toEqual([]);
  });

  it('keeps an advance payment without a category', () => {
    expect(build({ payments: 250 })).toEqual([
      { category: null, amount: -250 },
    ]);
  });
});
