import type {
  CreditCardEntity,
  CreditCardInvoice,
  TransactionEntity,
} from '@actual-app/core/types/models';
import { describe, expect, it } from 'vitest';

import { buildMonthlyInvoiceGroups } from './monthlyInvoiceGroups';

describe('buildMonthlyInvoiceGroups', () => {
  it('groups only purchases in the invoice period by card and due date', () => {
    const cards: CreditCardEntity[] = [
      {
        id: 'card',
        name: 'Visa',
        account_id: 'bank',
        card_account_id: 'ledger',
        institution: null,
        limit_amount: 100000,
        closing_day: 10,
        due_day: 20,
        color: null,
        tombstone: false,
      },
    ];
    const invoices: CreditCardInvoice[] = [
      {
        id: 'card:2026-01-10',
        card_id: 'card',
        period_start: '2025-12-11',
        closing_date: '2026-01-10',
        due_date: '2026-01-20',
        total_amount: 10000,
        paid_amount: 10000,
        remaining_amount: 10000,
      },
    ];
    const transactions: TransactionEntity[] = [
      { id: 'purchase', account: 'ledger', date: '2025-12-20', amount: -7000 },
      { id: 'refund', account: 'ledger', date: '2026-01-08', amount: 1000 },
      { id: 'next', account: 'ledger', date: '2026-01-11', amount: -2000 },
      { id: 'other', account: 'bank', date: '2026-01-05', amount: -1000 },
      {
        id: 'parent',
        account: 'ledger',
        date: '2026-01-06',
        amount: -4000,
        is_parent: true,
      },
      {
        id: 'split',
        account: 'ledger',
        date: '2026-01-06',
        amount: -4000,
        is_child: true,
      },
    ];

    expect(
      buildMonthlyInvoiceGroups(cards, invoices, transactions),
    ).toMatchObject([
      {
        card: { name: 'Visa' },
        transaction: { date: '2026-01-20', amount: -10000 },
      },
    ]);
    expect(
      buildMonthlyInvoiceGroups(cards, invoices, [transactions[0]]),
    ).toMatchObject([{ transaction: { amount: -10000 } }]);
  });

  it('adds up only the listed purchases when the list is filtered', () => {
    const cards: CreditCardEntity[] = [
      {
        id: 'card',
        name: 'Visa',
        account_id: 'bank',
        card_account_id: 'ledger',
        institution: null,
        limit_amount: 100000,
        closing_day: 10,
        due_day: 20,
        color: null,
        tombstone: false,
      },
    ];
    const invoices: CreditCardInvoice[] = [
      {
        id: 'invoice',
        card_id: 'card',
        period_start: '2025-12-11',
        closing_date: '2026-01-10',
        due_date: '2026-01-20',
        total_amount: 7000,
        paid_amount: 2000,
        remaining_amount: 5000,
      },
    ];
    const listed: TransactionEntity[] = [
      { id: 'food', account: 'ledger', date: '2025-12-20', amount: -3000 },
      {
        id: 'preview/food',
        account: 'ledger',
        date: '2025-12-21',
        amount: -500,
      },
    ];

    expect(
      buildMonthlyInvoiceGroups(cards, invoices, listed, {
        onlyListedPurchases: true,
      }),
    ).toMatchObject([{ transaction: { amount: -3000 } }]);
  });

  it('keeps only the purchases that match a search', () => {
    const cards = [
      { id: 'card', card_account_id: 'ledger' },
    ] as CreditCardEntity[];
    const invoices = [
      {
        id: 'invoice',
        card_id: 'card',
        period_start: '2025-12-11',
        closing_date: '2026-01-10',
        due_date: '2026-01-20',
        total_amount: 7000,
        paid_amount: 0,
        remaining_amount: 7000,
      },
    ] as CreditCardInvoice[];
    const purchases: TransactionEntity[] = [
      {
        id: 'food',
        account: 'ledger',
        date: '2025-12-20',
        amount: -3000,
        notes: 'Lunch #work',
      },
      { id: 'fuel', account: 'ledger', date: '2025-12-21', amount: -4000 },
    ];
    const search = (term: string) =>
      buildMonthlyInvoiceGroups(cards, invoices, purchases, {
        matchesSearch: purchase => !!purchase.notes?.includes(term),
      });

    expect(search('#work')).toMatchObject([{ transaction: { amount: -3000 } }]);
    expect(search('rent')).toEqual([]);
  });

  it('includes the full value of paid invoices only for the all-time history', () => {
    const cards: CreditCardEntity[] = [
      {
        id: 'card',
        name: 'Visa',
        account_id: 'bank',
        card_account_id: 'ledger',
        institution: null,
        limit_amount: 100000,
        closing_day: 10,
        due_day: 20,
        color: null,
        tombstone: false,
      },
    ];
    const invoices: CreditCardInvoice[] = [
      {
        id: 'invoice',
        card_id: 'card',
        period_start: '2025-12-11',
        closing_date: '2026-01-10',
        due_date: '2026-01-20',
        total_amount: 10000,
        paid_amount: 10000,
        remaining_amount: 0,
      },
    ];
    const purchases: TransactionEntity[] = [
      {
        id: 'purchase',
        account: 'ledger',
        date: '2025-12-20',
        amount: -10000,
      },
    ];

    expect(buildMonthlyInvoiceGroups(cards, invoices, purchases)).toEqual([]);
    expect(
      buildMonthlyInvoiceGroups(cards, invoices, purchases, {
        includePaid: true,
      }),
    ).toMatchObject([{ transaction: { date: '2026-01-20', amount: -10000 } }]);
  });
});
