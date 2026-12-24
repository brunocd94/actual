import type { CategoryEntity } from '@myfinances/core/types/models';

import { getCategoryFilterValues } from './categoryFilterUtils';

const categories: CategoryEntity[] = [
  { id: 'rent', name: 'Aluguel', group: 'home' },
  { id: 'utilities', name: 'Contas', group: 'home' },
  { id: 'groceries', name: 'Mercado', group: 'food' },
];

it('combines selected categories and groups without expanding an inferred parent', () => {
  const params = new URLSearchParams(
    'category=rent&categoryGroup=home&category=groceries',
  );
  expect(getCategoryFilterValues(params, categories).ids).toEqual([
    'rent',
    'groceries',
  ]);
  expect(
    getCategoryFilterValues(
      new URLSearchParams('categoryGroup=home&category=groceries'),
      categories,
    ).ids,
  ).toEqual(['groceries', 'rent', 'utilities']);
});
