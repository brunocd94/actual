import type { ReactNode } from 'react';
import { MemoryRouter } from 'react-router';

import type { Query } from '@myfinances/core/shared/query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { TestProviders } from '#mocks';
import { withPortuguese } from '#testing/withPortuguese';

import { MonthlyTransactions } from './MonthlyTransactions';

withPortuguese();

const historyQueries = vi.hoisted(() => [] as string[]);

vi.mock('#hooks/useAccounts', () => ({
  useAccounts: () => ({
    data: [{ id: 'bank', name: 'Banco' }],
    isPending: false,
  }),
}));
vi.mock('#hooks/useCategories', () => ({
  useCategories: () => ({ data: { list: [], grouped: [] }, isPending: false }),
}));
vi.mock('#hooks/usePayees', () => ({
  usePayees: () => ({ data: [], isPending: false }),
}));
vi.mock('#credit-cards', () => ({
  creditCardInvoiceQueries: { all: () => ['invoices'] },
  useCreditCards: () => ({ data: [], isPending: false }),
  useCreditCardInvoices: () => ({ data: [], isPending: false }),
}));
vi.mock('#hooks/useCachedSchedules', () => ({
  SchedulesProvider: ({ children }: { children: ReactNode }) => children,
  useCachedSchedules: () => ({ schedules: [] }),
}));
vi.mock('#hooks/useSchedules', () => ({ getSchedulesQuery: () => null }));
vi.mock('#hooks/usePreviewTransactions', () => ({
  usePreviewTransactions: () => ({
    previewTransactions: [],
    previewCategories: new Map(),
    isLoading: false,
  }),
}));
vi.mock('#queries/aqlQuery', () => ({
  aqlQuery: async (query: Query) => {
    const serialized = query.serializeAsString();
    return {
      data: serialized.includes('"$sum"')
        ? serialized.includes('"$gt"')
          ? 3000
          : 0
        : [],
    };
  },
}));
vi.mock('#hooks/useTransactions', async () => {
  const { useState } = await import('react');
  return {
    useTransactions: ({ query }: { query?: Query }) => {
      const [page, setPage] = useState(1);
      if (query) historyQueries.push(query.serializeAsString());
      const transactions = Array.from(
        { length: page === 1 ? 50 : 80 },
        (_, i) => ({
          id: `transaction-${i}`,
          account: 'bank',
          date: '2026-01-01',
          amount: 100,
        }),
      );
      return {
        transactions: query ? transactions : [],
        isPending: false,
        isFetchingNextPage: false,
        hasNextPage: page === 1,
        fetchNextPage: async () => {
          setPage(2);
          return { isFetchNextPageError: false };
        },
      };
    },
  };
});
vi.mock('#components/mobile/transactions/TransactionListWithBalances', () => ({
  TransactionListWithBalances: ({
    headerContent,
    belowSearch,
    transactions,
    onLoadMore,
  }: {
    headerContent: ReactNode;
    belowSearch: ReactNode;
    transactions: unknown[];
    onLoadMore: () => void;
  }) => (
    <>
      {headerContent}
      {belowSearch}
      <output data-testid="count">{transactions.length}</output>
      <button onClick={onLoadMore}>Load more</button>
    </>
  ),
}));

// This screen shows amounts in reais
vi.unmock('#util/regionalDefaults');

it('loads unfiltered history in pages without changing the full-history total', async () => {
  const user = userEvent.setup();
  render(
    <TestProviders>
      <MemoryRouter>
        <MonthlyTransactions />
      </MemoryRouter>
    </TestProviders>,
  );

  await user.click(screen.getByRole('button', { name: /Selecionar mês/ }));
  await user.click(screen.getByRole('button', { name: /^Sem filtro$/ }));
  await waitFor(() =>
    expect(screen.getByTestId('count')).toHaveTextContent('50'),
  );
  await waitFor(() => expect(screen.getByText('R$ 30,00')).toBeInTheDocument());
  expect(historyQueries.at(-1)).not.toContain('"date":{"$gte"');

  await user.click(screen.getByRole('button', { name: 'Load more' }));
  await waitFor(() =>
    expect(screen.getByTestId('count')).toHaveTextContent('80'),
  );
  expect(screen.getByText('R$ 30,00')).toBeInTheDocument();
});

it('applies the selected transaction type to history and its totals', async () => {
  const user = userEvent.setup();
  render(
    <TestProviders>
      <MemoryRouter initialEntries={['/accounts/all?type=transfer']}>
        <MonthlyTransactions />
      </MemoryRouter>
    </TestProviders>,
  );
  await user.click(screen.getByRole('button', { name: /Selecionar mês/ }));
  await user.click(screen.getByRole('button', { name: /^Sem filtro$/ }));
  await waitFor(() =>
    expect(
      historyQueries.some(query =>
        query.includes('"transfer_id":{"$ne":null}'),
      ),
    ).toBe(true),
  );
});
