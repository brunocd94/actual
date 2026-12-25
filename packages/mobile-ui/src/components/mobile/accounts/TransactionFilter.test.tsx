import { MemoryRouter, useLocation } from 'react-router';

import { generateAccount } from '@myfinances/core/mocks';
import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { accountQueries } from '#accounts';
import { categoryQueries } from '#budget';
import { creditCardQueries } from '#credit-cards';
import {
  createTestAppStore,
  createTestQueryClient,
  TestProviders,
} from '#mocks';
import { mergeSyncedPrefs } from '#prefs/prefsSlice';
import { withPortuguese } from '#testing/withPortuguese';

import { TransactionFilter } from './TransactionFilter';

withPortuguese();

function LocationDisplay() {
  const { search } = useLocation();
  return <output data-testid="location">{search}</output>;
}

it('filters by category group and subcategory and clears both', async () => {
  const user = userEvent.setup();
  const queryClient = createTestQueryClient();
  const store = createTestAppStore();
  store.dispatch(mergeSyncedPrefs({ 'account-color-bank': '#123456' }));
  const groups = [
    { id: 'home', name: 'Moradia', color: '#123456' },
    { id: 'food', name: 'Alimentação', color: '#654321' },
  ];
  const list = [
    { id: 'rent', name: 'Aluguel', group: 'home' },
    { id: 'groceries', name: 'Mercado', group: 'food' },
  ];
  queryClient.setQueryData(categoryQueries.list().queryKey, {
    grouped: groups,
    list,
  });
  queryClient.setQueryData(accountQueries.list().queryKey, [
    { ...generateAccount('Principal'), id: 'bank' },
  ]);
  queryClient.setQueryData(creditCardQueries.list().queryKey, []);

  render(
    <TestProviders queryClient={queryClient} store={store}>
      <MemoryRouter initialEntries={['/accounts/all']}>
        <TransactionFilter />
        <LocationDisplay />
      </MemoryRouter>
    </TestProviders>,
  );
  await act(() => Promise.resolve());

  await user.click(screen.getByRole('button', { name: 'Filtro' }));
  await user.click(screen.getByRole('button', { name: 'Contas' }));
  expect(
    screen.getByRole('button', { name: 'Principal' }).firstChild,
  ).toHaveStyle({
    backgroundColor: '#123456',
  });
  await user.click(screen.getByText('Principal'));
  expect(screen.getByTestId('location')).toHaveTextContent('account=bank');
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

  await user.click(screen.getByRole('button', { name: 'Filtro' }));
  await user.click(screen.getByRole('button', { name: 'Categorias' }));
  expect(
    screen.getByRole('button', { name: 'Moradia' }).firstChild,
  ).toHaveStyle({ backgroundColor: '#123456' });
  expect(
    screen.getByRole('button', { name: 'Aluguel' }).firstChild,
  ).toHaveStyle({ backgroundColor: '#123456' });
  await user.click(screen.getByText('Moradia'));
  expect(screen.getByTestId('location')).toHaveTextContent(
    'categoryGroup=home',
  );
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

  await user.click(screen.getByRole('button', { name: 'Filtro' }));
  await user.click(screen.getByRole('button', { name: 'Categorias' }));
  expect(screen.getByRole('button', { name: 'Mercado' })).toBeInTheDocument();
  await user.click(screen.getByText('Aluguel'));
  expect(screen.getByTestId('location')).toHaveTextContent('category=rent');

  await user.click(screen.getByRole('button', { name: 'Filtro' }));
  await user.click(screen.getByRole('button', { name: 'Categorias' }));
  await user.click(screen.getByText('Alimentação'));
  expect(screen.getByTestId('location')).toHaveTextContent(
    'categoryGroup=food',
  );
  expect(screen.getByTestId('location')).not.toHaveTextContent('category=rent');

  await user.click(screen.getByRole('button', { name: 'Filtro' }));
  await user.click(screen.getByRole('button', { name: 'Tipo de transação' }));
  await user.click(screen.getByRole('button', { name: 'Receitas' }));
  expect(screen.getByTestId('location')).toHaveTextContent('type=income');
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

  await user.click(screen.getByRole('button', { name: 'Filtro' }));
  await user.click(screen.getByRole('button', { name: 'Tipo de transação' }));
  await user.click(screen.getByRole('button', { name: 'Despesas' }));
  expect(screen.getByTestId('location')).toHaveTextContent('type=expense');

  await user.click(screen.getByRole('button', { name: 'Filtro' }));
  await user.click(screen.getByRole('button', { name: 'Tipo de transação' }));
  await user.click(screen.getByRole('button', { name: 'Transferências' }));
  expect(screen.getByTestId('location')).toHaveTextContent('type=transfer');

  await user.click(screen.getByRole('button', { name: 'Filtro' }));
  await user.click(
    screen.getByRole('button', { name: 'Limpar todos os filtros' }),
  );
  expect(screen.getByTestId('location')).toBeEmptyDOMElement();
});

it('does not offer account selection for an individual account', async () => {
  const user = userEvent.setup();
  render(
    <TestProviders>
      <MemoryRouter initialEntries={['/accounts/bank?account=bank']}>
        <TransactionFilter showAccounts={false} />
        <LocationDisplay />
      </MemoryRouter>
    </TestProviders>,
  );
  await user.click(screen.getByRole('button', { name: 'Filtro' }));
  expect(
    screen.queryByRole('button', { name: 'Contas' }),
  ).not.toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Tipo de transação' }));
  await user.click(screen.getByRole('button', { name: 'Transferências' }));
  await user.click(screen.getByRole('button', { name: 'Filtro' }));
  await user.click(
    screen.getByRole('button', { name: 'Limpar todos os filtros' }),
  );
  expect(screen.getByTestId('location')).toHaveTextContent('account=bank');
  expect(screen.getByTestId('location')).not.toHaveTextContent('type=');
});

it('keeps the category menu open for multiple categories after holding one', async () => {
  const user = userEvent.setup();
  const queryClient = createTestQueryClient();
  queryClient.setQueryData(categoryQueries.list().queryKey, {
    grouped: [
      { id: 'home', name: 'Moradia' },
      { id: 'food', name: 'Alimentação' },
    ],
    list: [
      { id: 'rent', name: 'Aluguel', group: 'home' },
      { id: 'groceries', name: 'Mercado', group: 'food' },
    ],
  });
  render(
    <TestProviders queryClient={queryClient}>
      <MemoryRouter>
        <TransactionFilter />
        <LocationDisplay />
      </MemoryRouter>
    </TestProviders>,
  );
  await user.click(screen.getByRole('button', { name: 'Filtro' }));
  await user.click(screen.getByRole('button', { name: 'Categorias' }));
  vi.useFakeTimers();
  try {
    const rent = screen.getByRole('button', { name: 'Aluguel' });
    fireEvent.pointerDown(rent, { pointerType: 'touch' });
    act(() => {
      vi.advanceTimersByTime(500);
    });
    fireEvent.pointerUp(rent, { pointerType: 'touch' });
    expect(screen.getByRole('button', { name: 'Aplicar' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Mercado' }));
    fireEvent.click(screen.getByRole('button', { name: 'Aplicar' }));
  } finally {
    vi.useRealTimers();
  }
  expect(screen.getByTestId('location')).toHaveTextContent(
    'category=rent&category=groceries',
  );
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});
