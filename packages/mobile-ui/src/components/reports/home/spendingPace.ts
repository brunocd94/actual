import * as monthUtils from '@myfinances/core/shared/months';

// Spending of this month and of the previous one, both up to today's day.
export function getSpendingPace(
  expenses: ReadonlyArray<{ date: string; amount: number }>,
  today: string,
) {
  const month = monthUtils.getMonth(today);
  const previous = monthUtils.subMonths(month, 1);
  const day = today.slice(8);
  const total = (target: string) =>
    -expenses
      .filter(item => item.date.startsWith(target) && item.date.slice(8) <= day)
      .reduce((sum, item) => sum + item.amount, 0);

  return { current: total(month), previous: total(previous) };
}
