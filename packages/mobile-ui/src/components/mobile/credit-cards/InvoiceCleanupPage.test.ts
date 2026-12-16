import type {
  CreditCardInvoice,
  TransactionEntity,
} from '@actual-app/core/types/models';
import { describe, expect, it } from 'vitest';

import { getDuplicateInvoicePayments } from './InvoiceCleanupPage';

describe('getDuplicateInvoicePayments', () => {
  it('finds repeated positive transfer payments in one invoice period', () => {
    const invoices = [
      {
        id: 'card:2026-12-10',
        period_start: '2026-11-11',
        closing_date: '2026-12-10',
        due_date: '2026-12-20',
      },
    ] as CreditCardInvoice[];
    const transactions = [
      { id: 'payment-1', date: '2026-12-05', amount: 5000, payee: 'transfer' },
      { id: 'payment-2', date: '2026-12-06', amount: 5000, payee: 'transfer' },
    ] as TransactionEntity[];

    expect(
      getDuplicateInvoicePayments(
        transactions,
        new Set(['transfer']),
        invoices,
      ).map(transaction => transaction.id),
    ).toEqual(['payment-1', 'payment-2']);
  });
});
