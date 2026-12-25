import type {
  CategoryEntity,
  TransactionEntity,
} from '@myfinances/core/types/models';
import { describe, expect, it } from 'vitest';

import { groupExpenseByCategory } from './expenseByCategory';

describe('groupExpenseByCategory', () => {
  it('groups expenses and excludes transfers', () => {
    const categories = [
      { id: 'food', name: 'Alimentação', tombstone: false },
    ] as CategoryEntity[];
    const transactions = [
      { id: '1', amount: -12000, category: 'food', payee: 'payee-food' },
      { id: '2', amount: -8000, category: 'food', payee: 'payee-food' },
      { id: '3', amount: -5000, category: 'food', payee: 'payee-transfer' },
      { id: '4', amount: 3000, category: null, payee: 'payee-income' },
    ] as TransactionEntity[];

    expect(
      groupExpenseByCategory(
        transactions,
        categories,
        new Set(['payee-transfer']),
      ),
    ).toEqual([
      {
        categoryId: 'food',
        name: 'Alimentação',
        amount: 20000,
      },
    ]);
  });
});
