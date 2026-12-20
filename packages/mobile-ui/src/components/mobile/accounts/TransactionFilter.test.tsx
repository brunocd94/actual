import { MemoryRouter, useLocation } from 'react-router';

import { generateAccount } from '@actual-app/core/mocks';
import { act, render, screen } from '@testing-library/react';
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

import { TransactionFilter } from './TransactionFilter';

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
    { id: 'home', name: 'Moradia' },
    { id: 'food', name: 'Alimentação' },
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

  await user.click(screen.getByRole('button', { name: 'Categorias' }));
  await user.click(screen.getByText('Moradia'));
  expect(screen.getByTestId('location')).toHaveTextContent(
    'categoryGroup=home',
  );

  await user.click(screen.getByRole('button', { name: 'Categorias' }));
  expect(screen.getByRole('button', { name: 'Mercado' })).toBeInTheDocument();
  await user.click(screen.getByText('Aluguel'));
  expect(screen.getByTestId('location')).toHaveTextContent('category=rent');

  await user.click(screen.getByRole('button', { name: 'Categorias' }));
  await user.click(screen.getByText('Alimentação'));
  expect(screen.getByTestId('location')).toHaveTextContent(
    'categoryGroup=food',
  );
  expect(screen.getByTestId('location')).not.toHaveTextContent('category=rent');

  await user.click(
    screen.getByRole('button', { name: 'Limpar todos os filtros' }),
  );
  expect(screen.getByTestId('location')).toBeEmptyDOMElement();
});
