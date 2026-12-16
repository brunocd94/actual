import { describe, expect, it } from 'vitest';

import type { TransactionEntity } from '@actual-app/core/types/models';

import { getMovableTransactions } from './MoveTransactionsPage';

function transaction(
  id: string,
  overrides: Partial<TransactionEntity> = {},
): TransactionEntity {
  return {
    id,
    account: 'account-1',
    amount: -1000,
    date: '2026-01-15',
    ...overrides,
  } as TransactionEntity;
}

describe('MoveTransactionsPage installment selection', () => {
  it('allows moving one transaction from an installment plan', () => {
    const first = transaction('first', { notes: '[installment:plan-1:1/3]' });
    const second = transaction('second', { notes: '[installment:plan-1:2/3]' });

    expect(getMovableTransactions([first, second])).toEqual([first, second]);
  });

  it('allows moving all movable transactions from the plan', () => {
    const transactions = [1, 2, 3].map(index =>
      transaction(`installment-${index}`, {
        notes: `[installment:plan-1:${index}/3]`,
      }),
    );
    expect(getMovableTransactions(transactions)).toHaveLength(3);
  });

  it('excludes parent, child and reconciled rows from bulk movement', () => {
    const transactions = [
      transaction('normal'),
      transaction('parent', { is_parent: true }),
      transaction('child', { is_child: true }),
      transaction('reconciled', { reconciled: true }),
    ];

    expect(getMovableTransactions(transactions).map(item => item.id)).toEqual([
      'normal',
    ]);
  });
});
