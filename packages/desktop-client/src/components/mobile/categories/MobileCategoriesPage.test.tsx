import { MemoryRouter } from 'react-router';

import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { categoryQueries } from '#budget';
import { createTestQueryClient, TestProviders } from '#mocks';

import { MobileCategoriesPage } from './MobileCategoriesPage';

const categories = {
  grouped: [
    {
      id: 'group-expense',
      name: 'Moradia',
      is_income: false,
      color: '#1976D2',
      icon: 'home',
      categories: [{ id: 'rent', name: 'Aluguel', group: 'group-expense' }],
    },
    {
      id: 'group-income',
      name: 'Salário',
      is_income: true,
      color: '#388E3C',
      icon: 'wallet',
      categories: [{ id: 'bonus', name: 'Bônus', group: 'group-income' }],
    },
  ],
  list: [
    { id: 'rent', name: 'Aluguel', group: 'group-expense' },
    { id: 'bonus', name: 'Bônus', group: 'group-income' },
  ],
};

describe('MobileCategoriesPage', () => {
  it('switches between expense and income categories', async () => {
    const user = userEvent.setup();
    const queryClient = createTestQueryClient();
    queryClient.setQueryData(categoryQueries.list().queryKey, categories);

    render(
      <TestProviders queryClient={queryClient}>
        <MemoryRouter initialEntries={['/settings/categories']}>
          <MobileCategoriesPage />
        </MemoryRouter>
      </TestProviders>,
    );
    await act(() => Promise.resolve());

    expect(screen.getByText('Moradia')).toBeInTheDocument();
    expect(screen.getByText('Aluguel')).toBeInTheDocument();
    expect(screen.queryByText('Salário')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Receitas' }));

    expect(screen.getByText('Salário')).toBeInTheDocument();
    expect(screen.getByText('Bônus')).toBeInTheDocument();
    expect(screen.queryByText('Moradia')).not.toBeInTheDocument();
  });

  it('opens a blank form when adding a subcategory', async () => {
    const user = userEvent.setup();
    const queryClient = createTestQueryClient();
    queryClient.setQueryData(categoryQueries.list().queryKey, categories);

    render(
      <TestProviders queryClient={queryClient}>
        <MemoryRouter>
          <MobileCategoriesPage />
        </MemoryRouter>
      </TestProviders>,
    );
    await act(() => Promise.resolve());

    await user.click(
      screen.getByRole('button', {
        name: 'Adicionar subcategoria a Moradia',
      }),
    );

    expect(
      screen.getByRole('dialog', { name: 'Adicionar subcategoria' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('textbox', { name: 'Nome da categoria' }),
    ).toHaveValue('');
  });
});
