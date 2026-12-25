import * as monthUtils from '@myfinances/core/shared/months';

import {
  transactionsQuery,
  usePlanningData,
  useTransactionRows,
} from '#components/mobile/budget/planning/usePlanningData';
import { getMonthProjections } from '#util/monthProjections';

// The expected income and expenses of consecutive months, oldest first.
export function useMonthProjections(months: string[]) {
  const last = months[months.length - 1];
  const data = usePlanningData(last);
  const end = monthUtils.lastDayOfMonth(
    last > monthUtils.currentMonth() ? last : monthUtils.currentMonth(),
  );
  const unconfirmed = useTransactionRows(
    `unconfirmed:${end}`,
    transactionsQuery()
      .filter({
        cleared: false,
        hide_from_totals: false,
        starting_balance_flag: false,
        date: { $lte: end },
      })
      .options({ splits: 'inline' }),
  );

  if (data.isLoading || unconfirmed.isPending) {
    return [];
  }

  return getMonthProjections({
    ...data,
    months,
    today: monthUtils.currentDay(),
    unconfirmed: unconfirmed.data ?? [],
  });
}
