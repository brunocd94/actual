import type { TransactionEntity } from '@myfinances/core/types/models';

import {
  getTransactionTypeQuery,
  matchesTransactionType,
} from './transactionTypeFilter';

const transaction = {
  id: 'transaction',
  account: 'bank',
  date: '2026-01-01',
  amount: 100,
} satisfies TransactionEntity;

it('filters income and expenses without including transfers', () => {
  expect(matchesTransactionType(transaction, 'income')).toBe(true);
  expect(
    matchesTransactionType({ ...transaction, amount: -100 }, 'expense'),
  ).toBe(true);
  expect(
    matchesTransactionType({ ...transaction, transfer_id: 'other' }, 'income'),
  ).toBe(false);
  expect(
    matchesTransactionType(
      { ...transaction, amount: -100, transfer_id: 'other' },
      'expense',
    ),
  ).toBe(false);
  expect(
    matchesTransactionType(
      { ...transaction, transfer_id: 'other' },
      'transfer',
    ),
  ).toBe(true);
  expect(matchesTransactionType(transaction, 'transfer')).toBe(false);
  // An initial balance is neither income nor expense.
  expect(
    matchesTransactionType(
      { ...transaction, starting_balance_flag: true },
      'income',
    ),
  ).toBe(false);
  expect(getTransactionTypeQuery('income')).toEqual({
    transfer_id: null,
    starting_balance_flag: false,
    amount: { $gt: 0 },
  });
  expect(getTransactionTypeQuery('expense')).toEqual({
    transfer_id: null,
    starting_balance_flag: false,
    amount: { $lt: 0 },
  });
  expect(getTransactionTypeQuery('transfer')).toEqual({
    transfer_id: { $ne: null },
  });
});
