import { MemoryRouter } from 'react-router';

import { generateAccount } from '@actual-app/core/mocks';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { createTestAppStore, TestProviders } from '#mocks';
import { withPortuguese } from '#testing/withPortuguese';

import { AccountsPage } from './AccountsPage';

withPortuguese();

const { accounts, navigate } = vi.hoisted(() => ({
  accounts: [] as ReturnType<typeof generateAccount>[],
  navigate: vi.fn(),
}));

vi.mock('#hooks/useNavigate', () => ({ useNavigate: () => navigate }));
vi.mock('#hooks/useAccounts', () => ({
  useAccounts: () => ({ data: accounts }),
}));
vi.mock('#credit-cards', () => ({
  useCreditCards: () => ({ data: [] }),
}));
vi.mock('#hooks/useAccountBalances', () => ({
  useAccountBalances: () => ({}),
}));
vi.mock('#hooks/useAccountBalanceSummary', () => ({
  useAccountBalanceSummary: () => ({ cleared: 0, pendingByAccount: new Map() }),
}));
vi.mock('#components/spreadsheet/CellValue', () => ({
  CellValue: () => null,
  CellValueText: () => null,
}));

it('opens account transactions and reveals editing only after a right swipe', async () => {
  const user = userEvent.setup();
  const store = createTestAppStore();
  accounts.push({ ...generateAccount('Principal'), id: 'bank', closed: 0 });
  render(
    <TestProviders store={store}>
      <MemoryRouter>
        <AccountsPage />
      </MemoryRouter>
    </TestProviders>,
  );

  expect(
    screen.queryByRole('button', { name: 'Sort accounts' }),
  ).not.toBeInTheDocument();
  expect(
    screen.queryByRole('button', { name: 'Editar conta' }),
  ).not.toBeInTheDocument();
  await user.click(screen.getByTestId('account-list-item'));
  expect(navigate).toHaveBeenCalledWith('/accounts/bank');

  const row = screen.getByTestId('account-list-item');
  fireEvent.touchStart(row, { touches: [{ clientX: 20, clientY: 10 }] });
  fireEvent.touchMove(row, { touches: [{ clientX: 80, clientY: 10 }] });
  fireEvent.touchEnd(row, { changedTouches: [{ clientX: 80, clientY: 10 }] });
  await user.click(screen.getByRole('button', { name: 'Editar conta' }));
  expect(store.getState().modals.modalStack).toEqual([
    { name: 'add-local-account', options: { accountId: 'bank' } },
  ]);
  fireEvent.touchStart(row, { touches: [{ clientX: 80, clientY: 10 }] });
  fireEvent.touchMove(row, { touches: [{ clientX: 20, clientY: 10 }] });
  fireEvent.touchEnd(row, { changedTouches: [{ clientX: 20, clientY: 10 }] });
  expect(
    screen.queryByRole('button', { name: 'Editar conta' }),
  ).not.toBeInTheDocument();
});
