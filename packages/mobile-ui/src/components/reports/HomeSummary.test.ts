import { describe, expect, it } from 'vitest';

import {
  getFutureInvoices,
  getNextPendingInvoice,
  getOpenAndPastInvoices,
} from './HomeSummary';

describe('getNextPendingInvoice', () => {
  it('returns the earliest unpaid invoice in the selected month', () => {
    const invoices = [
      {
        card_id: 'card-later',
        due_date: '2026-12-25',
        remaining_amount: 2000,
      },
      {
        card_id: 'card-earlier',
        due_date: '2026-12-20',
        remaining_amount: 8861,
      },
      {
        card_id: 'card-paid',
        due_date: '2026-12-10',
        remaining_amount: 0,
      },
    ];

    expect(getNextPendingInvoice('2026-12', invoices)).toEqual({
      card_id: 'card-earlier',
      due_date: '2026-12-20',
      remaining_amount: 8861,
    });
  });

  describe('getOpenAndPastInvoices', () => {
    it('selects open invoices and the latest closed invoice per card', () => {
      const cards = [
        { id: 'card-primary', name: 'Cartão Principal' },
        { id: 'card-secondary', name: 'Cartão Secundário' },
        { id: 'card-empty', name: 'Cartão Zerado' },
      ];
      const invoices = [
        {
          card_id: 'card-primary',
          due_date: '2026-11-20',
          remaining_amount: 0,
          total_amount: 26100,
        },
        {
          card_id: 'card-primary',
          due_date: '2026-12-20',
          remaining_amount: 26100,
          total_amount: 26100,
        },
        {
          card_id: 'card-secondary',
          due_date: '2026-10-23',
          remaining_amount: 0,
          total_amount: 66100,
        },
        {
          card_id: 'card-empty',
          due_date: '2026-12-23',
          remaining_amount: 0,
          total_amount: 0,
        },
      ];

      const result = getOpenAndPastInvoices(cards, invoices, '2026-12');

      expect(result.openByCard).toEqual([
        { card: cards[0], invoice: invoices[1] },
      ]);
      expect(result.pastByCard).toEqual([
        { card: cards[0], invoice: invoices[0] },
        { card: cards[1], invoice: invoices[2] },
      ]);
    });
  });

  it('ignores invoices outside the selected month', () => {
    const invoices = [
      {
        card_id: 'card-outside',
        due_date: '2027-01-20',
        remaining_amount: 5000,
      },
    ];

    expect(getNextPendingInvoice('2026-12', invoices)).toBeNull();
  });
});

describe('getFutureInvoices', () => {
  it('returns the first unpaid invoice after the current one of each card', () => {
    const cards = [{ id: 'card' }, { id: 'card-without-future' }];
    const current = {
      card_id: 'card',
      due_date: '2026-12-20',
      remaining_amount: 1000,
    };
    const next = {
      card_id: 'card',
      due_date: '2027-01-20',
      remaining_amount: 2000,
    };
    const later = {
      card_id: 'card',
      due_date: '2027-02-20',
      remaining_amount: 3000,
    };

    expect(
      getFutureInvoices(
        cards,
        [later, current, next],
        [{ card: cards[0], invoice: current }],
        '2026-12',
      ),
    ).toEqual([{ card: cards[0], invoice: next }]);
  });
});
