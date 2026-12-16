import type { TransactionEntity } from '@actual-app/core/types/models';
import { describe, expect, it } from 'vitest';

import { getMovableTransactions } from './MoveTransactionsPage';

describe('getMovableTransactions', () => {
  it('excludes reconciled, parent and child transactions', () => {
    const transactions = [
      { id: 'normal', reconciled: false },
      { id: 'reconciled', reconciled: true },
      { id: 'parent', reconciled: false, is_parent: true },
      { id: 'child', reconciled: false, is_child: true },
    ] as TransactionEntity[];

    expect(
      getMovableTransactions(transactions).map(transaction => transaction.id),
    ).toEqual(['normal']);
  });
});
