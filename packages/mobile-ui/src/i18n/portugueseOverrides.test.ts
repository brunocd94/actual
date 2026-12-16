import { describe, expect, it } from 'vitest';

import { updatePortugueseTransactionTerms } from './portugueseOverrides';

describe('updatePortugueseTransactionTerms', () => {
  it('updates singular and plural status labels while preserving translation keys', () => {
    expect(
      updatePortugueseTransactionTerms({
        Cleared: 'Compensada',
        Uncleared: 'não compensada',
        balances: 'Saldos compensados e transações compensadas',
      }),
    ).toEqual({
      Cleared: 'Efetivada',
      Uncleared: 'não efetivada',
      balances: 'Saldos efetivados e transações efetivadas',
    });
  });
});
