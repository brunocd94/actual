import type { CategoryGroupEntity } from '@myfinances/core/types/models';
import { describe, expect, it } from 'vitest';

import { getExpenseSlices, getRingSegments, OTHERS_ID } from './expenseSlices';

const groups = [
  {
    id: 'home',
    name: 'Casa',
    color: '#111111',
    categories: [{ id: 'rent' }, { id: 'power' }],
  },
  {
    id: 'food',
    name: 'Comida',
    color: '#111111',
    categories: [{ id: 'market' }],
  },
] as CategoryGroupEntity[];

describe('getExpenseSlices', () => {
  const slices = getExpenseSlices(
    [
      { categoryId: 'market', name: 'Mercado', amount: 500 },
      { categoryId: 'rent', name: 'Aluguel', amount: 400 },
      { categoryId: 'power', name: 'Luz', amount: 200 },
      { categoryId: '', name: 'Sem categoria', amount: 50 },
    ],
    groups,
  );

  it('adds subcategories into their category, largest first', () => {
    expect(slices.map(slice => [slice.name, slice.amount])).toEqual([
      ['Casa', 600],
      ['Comida', 500],
      ['Sem categoria', 50],
    ]);
  });

  it('gives categories sharing a color different ones', () => {
    expect(slices[0].color).toBe('#111111');
    expect(slices[1].color).not.toBe('#111111');
  });

  it('sums up the smallest categories in the ring', () => {
    const many = Array.from({ length: 8 }, (_, index) => ({
      ...slices[0],
      id: String(index),
      amount: 10,
    }));
    const segments = getRingSegments(many, 'Outras');

    expect(segments).toHaveLength(6);
    expect(segments[5]).toMatchObject({ id: OTHERS_ID, amount: 30 });
  });
});
