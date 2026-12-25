import type { TransactionEntity } from '@myfinances/core/types/models';

import { getBatchChanges, getMovableTransactions, toTag } from './batchEdit';

const transaction = {
  id: 'one',
  account: 'bank',
  date: '2026-01-01',
  amount: -100,
  notes: 'Mercado #casa',
} satisfies TransactionEntity;

describe('batch edit', () => {
  it('builds the change of each action', () => {
    expect(getBatchChanges([transaction], 'category', 'food')).toEqual({
      updated: [{ id: 'one', category: 'food' }],
    });
    expect(getBatchChanges([transaction], 'status', 'pending')).toEqual({
      updated: [{ id: 'one', cleared: false }],
    });
    expect(getBatchChanges([transaction], 'delete', '')).toEqual({
      deleted: [{ id: 'one' }],
    });
  });

  it('adds a tag once', () => {
    expect(toTag(' #Viagem 2026 ')).toBe('#Viagem2026');
    expect(getBatchChanges([transaction], 'tag', 'viagem')).toEqual({
      updated: [{ id: 'one', notes: 'Mercado #casa #viagem' }],
    });
    expect(getBatchChanges([transaction], 'tag', 'casa')).toEqual({
      updated: [{ id: 'one', notes: 'Mercado #casa' }],
    });
  });

  it('includes parts of a split only to change their category', () => {
    const part = { ...transaction, id: 'part', is_child: true };
    expect(getMovableTransactions([part])).toEqual([]);
    expect(getMovableTransactions([part], 'category')).toEqual([part]);
  });
});
