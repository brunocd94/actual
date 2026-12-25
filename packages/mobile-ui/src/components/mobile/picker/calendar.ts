import * as monthUtils from '@myfinances/core/shared/months';

// The days of a 'yyyy-MM' month, led by the blanks before its first weekday.
export function getCalendarDays(month: string): Array<string | null> {
  const [year, monthNumber] = month.split('-').map(Number);
  const blanks = new Date(year, monthNumber - 1, 1).getDay();
  const length = new Date(year, monthNumber, 0).getDate();
  return [
    ...Array<null>(blanks).fill(null),
    ...Array.from(
      { length },
      (_, index) => `${month}-${String(index + 1).padStart(2, '0')}`,
    ),
  ];
}

export function formatDay(day: string) {
  return day ? monthUtils.format(day, 'dd/MM/yyyy') : '';
}
