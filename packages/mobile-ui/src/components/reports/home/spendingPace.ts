import * as monthUtils from '@myfinances/core/shared/months';

export const PACE_MONTHS = 3;

// Spending of the last months, newest first, all up to today's day.
export function getSpendingPace(
  expenses: ReadonlyArray<{ date: string; amount: number }>,
  today: string,
) {
  const current = monthUtils.getMonth(today);
  const day = today.slice(8);

  return Array.from({ length: PACE_MONTHS }, (_, index) => {
    const month = monthUtils.subMonths(current, index);

    return {
      month,
      amount: -expenses
        .filter(
          item => item.date.startsWith(month) && item.date.slice(8) <= day,
        )
        .reduce((sum, item) => sum + item.amount, 0),
    };
  });
}
