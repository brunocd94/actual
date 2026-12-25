import { MemoryRouter, useLocation } from 'react-router';

import { generateAccount } from '@myfinances/core/mocks';
import type {
  CreditCardEntity,
  CreditCardInvoice,
} from '@myfinances/core/types/models';
import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { accountQueries } from '#accounts';
import { creditCardInvoiceQueries, creditCardQueries } from '#credit-cards';
import { createTestQueryClient, TestProviders } from '#mocks';
import { withPortuguese } from '#testing/withPortuguese';

import {
  CREDIT_CARD_BRANDS,
  MobileCreditCardsPage,
} from './MobileCreditCardsPage';

withPortuguese([
  'Add credit card',
  'Drag {{name}}',
  'Pay invoice',
  'Select month',
  'View credit card {{name}} transactions',
]);

function LocationDisplay() {
  const location = useLocation();
  return (
    <output data-testid="current-location">
      {location.pathname}
      {location.search}
    </output>
  );
}

describe('MobileCreditCardsPage', () => {
  it('reorders cards with the keyboard and keeps the order after remounting', async () => {
    const user = userEvent.setup();
    const queryClient = createTestQueryClient();
    const card: CreditCardEntity = {
      id: 'first',
      name: 'Primeiro',
      institution: 'Banco',
      account_id: 'bank',
      card_account_id: 'first-account',
      limit_amount: 10000,
      closing_day: 10,
      due_day: 20,
      color: '#123456',
      tombstone: false,
    };
    queryClient.setQueryData(creditCardQueries.list().queryKey, [
      card,
      {
        ...card,
        id: 'second',
        name: 'Segundo',
        card_account_id: 'second-account',
      },
    ]);
    queryClient.setQueryData(creditCardInvoiceQueries.list().queryKey, []);
    queryClient.setQueryData(accountQueries.list().queryKey, []);
    const page = (
      <TestProviders queryClient={queryClient}>
        <MemoryRouter initialEntries={['/cards']}>
          <MobileCreditCardsPage />
        </MemoryRouter>
      </TestProviders>
    );
    const { unmount } = render(page);
    await act(() => Promise.resolve());
    const dragButton = screen.getByRole('button', {
      name: 'Arrastar Primeiro',
    });
    act(() => dragButton.focus());
    await user.keyboard('{Enter}{ArrowDown}{Enter}');

    const names = () =>
      screen.getAllByTestId('credit-card-row').map(row =>
        within(row)
          .getByRole('button', { name: /Ver gastos do cartão/ })
          .getAttribute('aria-label'),
      );
    expect(names()).toEqual([
      'Ver gastos do cartão Segundo',
      'Ver gastos do cartão Primeiro',
    ]);
    unmount();
    render(page);
    expect(names()).toEqual([
      'Ver gastos do cartão Segundo',
      'Ver gastos do cartão Primeiro',
    ]);
  });

  it('offers Brazilian and international card brands', () => {
    expect(CREDIT_CARD_BRANDS).toEqual(
      expect.arrayContaining([
        'Visa',
        'Mastercard',
        'Elo',
        'Hipercard',
        'American Express',
        'Diners Club',
        'Cabal',
      ]),
    );
  });

  it('uses the shared month picker for card invoices', async () => {
    const user = userEvent.setup();
    const queryClient = createTestQueryClient();
    queryClient.setQueryData(creditCardQueries.list().queryKey, []);
    queryClient.setQueryData(creditCardInvoiceQueries.list().queryKey, []);
    queryClient.setQueryData(accountQueries.list().queryKey, []);

    render(
      <TestProviders queryClient={queryClient}>
        <MemoryRouter initialEntries={['/cards']}>
          <MobileCreditCardsPage />
        </MemoryRouter>
      </TestProviders>,
    );
    await act(() => Promise.resolve());

    const monthPicker = screen.getByRole('button', {
      name: /Select month|Selecionar mês/i,
    });
    await user.click(monthPicker);

    expect(monthPicker).toHaveAttribute('aria-expanded', 'true');
  });

  it('opens the credit card form when no cards have been added', async () => {
    const user = userEvent.setup();
    const queryClient = createTestQueryClient();
    queryClient.setQueryData(creditCardQueries.list().queryKey, []);
    queryClient.setQueryData(creditCardInvoiceQueries.list().queryKey, []);
    queryClient.setQueryData(accountQueries.list().queryKey, []);

    render(
      <TestProviders queryClient={queryClient}>
        <MemoryRouter initialEntries={['/cards']}>
          <MobileCreditCardsPage />
        </MemoryRouter>
      </TestProviders>,
    );
    await act(() => Promise.resolve());

    const addButtons = screen.getAllByRole('button', {
      name: 'Adicionar cartão',
    });
    await user.click(addButtons[0]);

    expect(
      screen.getByRole('dialog', { name: 'Adicionar cartão' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Card name' })).toHaveValue('');
  });

  it('starts payment for the oldest unpaid invoice', async () => {
    const user = userEvent.setup();
    const queryClient = createTestQueryClient();
    const card: CreditCardEntity = {
      id: 'card-1',
      name: 'Cartão principal',
      institution: 'Banco',
      account_id: 'bank-1',
      card_account_id: 'card-account-1',
      limit_amount: 100000,
      closing_day: 10,
      due_day: 20,
      color: '#123456',
      tombstone: false,
    };
    const invoices: CreditCardInvoice[] = [
      {
        id: 'card-1:2026-01-10',
        card_id: 'card-1',
        period_start: '2025-12-11',
        closing_date: '2026-01-10',
        due_date: '2026-01-20',
        total_amount: 10000,
        paid_amount: 5000,
        remaining_amount: 5000,
      },
      {
        id: 'card-1:2026-02-10',
        card_id: 'card-1',
        period_start: '2026-01-11',
        closing_date: '2026-02-10',
        due_date: '2026-02-20',
        total_amount: 2000,
        paid_amount: 0,
        remaining_amount: 2000,
      },
    ];

    queryClient.setQueryData(creditCardQueries.list().queryKey, [card]);
    queryClient.setQueryData(
      creditCardInvoiceQueries.list().queryKey,
      invoices,
    );
    queryClient.setQueryData(accountQueries.list().queryKey, [
      { ...generateAccount('Banco'), id: 'bank-1' },
    ]);

    render(
      <TestProviders queryClient={queryClient}>
        <MemoryRouter initialEntries={['/cards']}>
          <MobileCreditCardsPage />
          <LocationDisplay />
        </MemoryRouter>
      </TestProviders>,
    );

    await user.click(screen.getByRole('button', { name: 'Pagar fatura' }));

    expect(screen.getByTestId('current-location')).toHaveTextContent(
      '/transactions/new?type=transfer&account=bank-1&card=card-1&amount=50',
    );
  });
});
