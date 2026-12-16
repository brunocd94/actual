import type {
  AccountEntity,
  TransactionEntity,
} from '@actual-app/core/types/models';
import { describe, expect, it } from 'vitest';

import {
  calculateBalanceForecast,
  findTransactionInconsistencies,
  suggestCategoryFromHistory,
} from './helpers';

describe('financial insights helpers', () => {
  it('builds 7, 30 and 90 day forecast points', () => {
    expect(calculateBalanceForecast(100000, 90000, 90)).toEqual([
      { days: 0, balance: 100000 },
      { days: 7, balance: 107000 },
      { days: 30, balance: 130000 },
      { days: 90, balance: 190000 },
    ]);
  });

  it('finds duplicates and uncategorized expenses', () => {
    const account = { id: 'account', name: 'Conta' } as AccountEntity;
    const transactions = [
      {
        id: '1',
        account: 'account',
        date: '2026-12-13',
        amount: -1000,
        notes: 'Mercado',
      },
      {
        id: '2',
        account: 'account',
        date: '2026-12-13',
        amount: -1000,
        notes: 'Mercado',
      },
    ] as TransactionEntity[];

    const findings = findTransactionInconsistencies(transactions, [account]);
    expect(
      findings.some(item => item.title === 'Possível lançamento duplicado'),
    ).toBe(true);
  });

  it('suggests the category used most often for a payee', () => {
    const transactions = [
      { id: '1', payee: 'market', category: 'food' },
      { id: '2', payee: 'market', category: 'food' },
      { id: '3', payee: 'market', category: 'transport' },
    ] as TransactionEntity[];

    expect(suggestCategoryFromHistory('market', 'Mercado', transactions)).toBe(
      'food',
    );
  });
});
