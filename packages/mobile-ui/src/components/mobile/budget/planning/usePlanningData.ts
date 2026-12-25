import { useMemo } from 'react';

import * as monthUtils from '@myfinances/core/shared/months';
import { q } from '@myfinances/core/shared/query';
import type { Query } from '@myfinances/core/shared/query';
import { useQuery } from '@tanstack/react-query';

import { useCreditCardInvoices, useCreditCards } from '#credit-cards';
import { useAccounts } from '#hooks/useAccounts';
import { usePayees } from '#hooks/usePayees';
import { useSchedules } from '#hooks/useSchedules';
import { aqlQuery } from '#queries/aqlQuery';
import type { PlanningTransaction } from '#util/planning';

export function useTransactionRows(key: string, query: Query) {
  return useQuery({
    queryKey: ['planning', key],
    queryFn: async () => {
      const { data } = await aqlQuery(
        query.select([
          'id',
          'date',
          'amount',
          'account',
          'schedule',
          'notes',
          'cleared',
          { payee_name: 'payee.name' },
          { transfer_acct: 'payee.transfer_acct' },
        ]),
      );
      return data as PlanningTransaction[];
    },
    // Always read again when the view is opened.
    gcTime: 0,
  });
}

export function transactionsQuery() {
  return q('transactions');
}

// Accounts, cards, fixed entries and every card invoice up to `lastMonth`.
export function usePlanningData(lastMonth: string) {
  const schedulesQuery = useMemo(() => q('schedules').select('*'), []);
  const { schedules, statuses, isLoading } = useSchedules({
    query: schedulesQuery,
  });
  const accounts = useAccounts();
  const payees = usePayees();
  const cards = useCreditCards();
  // Invoices are only listed up to this day, so it has to reach past the
  // months being shown.
  const invoices = useCreditCardInvoices(
    monthUtils.lastDayOfMonth(monthUtils.addMonths(lastMonth, 2)),
  );

  return {
    schedules,
    statuses,
    accounts: accounts.data ?? [],
    payees: payees.data ?? [],
    cards: cards.data ?? [],
    invoices: invoices.data ?? [],
    isLoading:
      isLoading ||
      accounts.isPending ||
      payees.isPending ||
      cards.isPending ||
      invoices.isPending,
  };
}
