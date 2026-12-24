import * as monthUtils from '@myfinances/core/shared/months';
import { getScheduledAmount } from '@myfinances/core/shared/schedules';
import type {
  PayeeEntity,
  RecurConfig,
  ScheduleEntity,
} from '@myfinances/core/types/models';

export type FixedEntryType = 'expense' | 'income' | 'transfer';
export type FixedEntryFrequency = 'weekly' | 'monthly' | 'yearly';

export function getFixedEntryType(
  schedule: ScheduleEntity,
  payees: readonly PayeeEntity[],
): FixedEntryType {
  const payee = payees.find(item => item.id === schedule._payee);
  if (payee?.transfer_acct) {
    return 'transfer';
  }
  return getScheduledAmount(schedule._amount) > 0 ? 'income' : 'expense';
}

// Fixed entries are the active schedules that repeat.
export function getFixedSchedules(
  schedules: readonly ScheduleEntity[],
): ScheduleEntity[] {
  return schedules
    .filter(
      schedule =>
        !schedule.completed &&
        !schedule.tombstone &&
        typeof schedule._date === 'object' &&
        schedule._date != null,
    )
    .sort((left, right) =>
      (left.next_date ?? '').localeCompare(right.next_date ?? ''),
    );
}

export function getMonthlyAmount(schedule: ScheduleEntity): number {
  const amount = Math.abs(getScheduledAmount(schedule._amount));
  const date = schedule._date;
  if (typeof date !== 'object' || date == null) {
    return amount;
  }
  const interval = date.interval || 1;
  switch (date.frequency) {
    case 'daily':
      return Math.round((amount * 365) / 12 / interval);
    case 'weekly':
      return Math.round((amount * 52) / 12 / interval);
    case 'yearly':
      return Math.round(amount / 12 / interval);
    default:
      return Math.round(amount / interval);
  }
}

// Keeps options set on the full schedule screen (interval, end date...) as long
// as the first date and the frequency stay the same.
export function buildFixedDateConfig({
  start,
  frequency,
  previous,
  previousNextDate,
}: {
  start: string;
  frequency: FixedEntryFrequency;
  previous?: RecurConfig;
  previousNextDate?: string;
}): RecurConfig {
  if (
    previous &&
    previous.frequency === frequency &&
    start === previousNextDate
  ) {
    return previous;
  }

  // The 31st is stored as "last day of the month", which is what it means.
  const isLastDay =
    frequency === 'monthly' && monthUtils.parseDate(start).getDate() === 31;

  return {
    start,
    frequency,
    patterns: isLastDay ? [{ type: 'day', value: -1 }] : [],
    skipWeekend: previous?.skipWeekend ?? false,
    weekendSolveMode: previous?.weekendSolveMode ?? 'after',
    endMode: 'never',
    endOccurrences: 1,
    endDate: monthUtils.currentDay(),
  };
}
