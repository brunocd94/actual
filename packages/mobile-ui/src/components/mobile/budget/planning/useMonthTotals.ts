import { send } from '@actual-app/core/platform/client/connection';
import * as monthUtils from '@actual-app/core/shared/months';
import { q } from '@actual-app/core/shared/query';
import { keepPreviousData, useQuery } from '@tanstack/react-query';

import { useSyncedPref } from '#hooks/useSyncedPref';
import { aqlQuery } from '#queries/aqlQuery';

// Money that came in or went out, with or without a category. Transfers only
// move it around, and the starting balance is not income.
async function sumMonth(month: string, amount: { $gt: 0 } | { $lt: 0 }) {
  const { data } = await aqlQuery(
    q('transactions')
      .filter({
        $and: [
          { date: { $gte: monthUtils.firstDayOfMonth(month) } },
          { date: { $lte: monthUtils.lastDayOfMonth(month) } },
        ],
        amount,
        'account.offbudget': false,
        'payee.transfer_acct': null,
        starting_balance_flag: false,
      })
      .calculate({ $sum: '$amount' }),
  );
  return Math.abs(Number(data) || 0);
}

export type MonthTotals = {
  month: string;
  budgeted: number;
  spent: number;
  income: number;
  // Spent per expense category id, as a positive number.
  categories: Record<string, number>;
};

export function useMonthTotals(months: string[]) {
  const [budgetType] = useSyncedPref('budgetType');
  const handler =
    budgetType === 'tracking'
      ? 'tracking-budget-month'
      : 'envelope-budget-month';

  return useQuery({
    queryKey: ['planning', 'totals', handler, ...months],
    queryFn: () =>
      Promise.all(
        months.map(async month => {
          const [cells, income, spent] = await Promise.all([
            send(handler, { month }),
            sumMonth(month, { $gt: 0 }),
            sumMonth(month, { $lt: 0 }),
          ]);
          const totals: MonthTotals = {
            month,
            budgeted: 0,
            spent,
            income,
            categories: {},
          };
          for (const cell of cells) {
            const name = cell.name.split('!')[1] ?? cell.name;
            const value = Number(cell.value) || 0;
            if (name === 'total-budgeted') {
              // Negative in the envelope budget.
              totals.budgeted = Math.abs(value);
            } else if (name.startsWith('sum-amount-')) {
              totals.categories[name.slice('sum-amount-'.length)] = -value;
            }
          }
          return totals;
        }),
      ),
    gcTime: 0,
    // Keeps the numbers on screen while another set of months loads.
    placeholderData: keepPreviousData,
  });
}
