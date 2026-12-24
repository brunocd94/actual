import type { TransactionEntity } from '@myfinances/core/types/models';
import { describe, expect, it } from 'vitest';

import { suggestCategoryFromHistory } from './helpers';

describe('financial insights helpers', () => {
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
