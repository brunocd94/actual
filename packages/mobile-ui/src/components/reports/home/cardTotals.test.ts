import { describe, expect, it } from 'vitest';

import { getCardTotals } from './cardTotals';

describe('getCardTotals', () => {
  it('lists every card, largest first', () => {
    const cards = ['small', 'paid', 'large'].map(id => ({ id }));
    const invoices = [
      { card_id: 'small', remaining_amount: 100 },
      { card_id: 'large', remaining_amount: 300 },
      { card_id: 'large', remaining_amount: 200 },
      { card_id: 'paid', remaining_amount: 0 },
    ];

    expect(
      getCardTotals(cards, invoices).map(item => [item.card.id, item.amount]),
    ).toEqual([
      ['large', 500],
      ['small', 100],
      ['paid', 0],
    ]);
  });

  it('leaves deleted cards out', () => {
    const cards = [{ id: 'kept' }, { id: 'gone', tombstone: true }];

    expect(getCardTotals(cards, []).map(item => item.card.id)).toEqual([
      'kept',
    ]);
  });
});
