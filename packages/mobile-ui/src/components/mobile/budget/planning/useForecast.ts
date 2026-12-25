import * as monthUtils from '@myfinances/core/shared/months';

import { buildForecast, getCashAccountIds } from '#util/planning';

import {
  transactionsQuery,
  usePlanningData,
  useTransactionRows,
} from './usePlanningData';

// Today's balance and what the next months are expected to do to it.
export function useForecast(monthCount: number) {
  const today = monthUtils.currentDay();
  const data = usePlanningData(
    monthUtils.addMonths(monthUtils.getMonth(today), monthCount),
  );
  const cashIds = getCashAccountIds(data.accounts, data.cards);
  // The same money as the balance on the home screen: what is cleared up to the
  // end of this month. Everything else is still ahead.
  const monthEnd = monthUtils.lastDayOfMonth(today);
  const past = useTransactionRows(
    `past:${cashIds.join()}`,
    transactionsQuery().filter({
      account: { $oneof: cashIds },
      cleared: true,
      date: { $lte: monthEnd },
    }),
  );
  const future = useTransactionRows(
    `future:${cashIds.join()}`,
    transactionsQuery().filter({
      account: { $oneof: cashIds },
      $or: [{ cleared: false }, { date: { $gt: monthEnd } }],
    }),
  );

  if (data.isLoading || past.isPending || future.isPending) {
    return null;
  }

  const balance = (past.data ?? []).reduce((sum, row) => sum + row.amount, 0);
  const months = buildForecast({
    ...data,
    today,
    monthCount,
    balance,
    // What is late and still uncleared counts from today.
    futureTransactions: (future.data ?? []).map(transaction =>
      transaction.date < today ? { ...transaction, date: today } : transaction,
    ),
  });

  return { balance, months };
}
