import * as monthUtils from '@myfinances/core/shared/months';
import { getScheduledAmount } from '@myfinances/core/shared/schedules';
import type { ScheduleStatuses } from '@myfinances/core/shared/schedules';
import type {
  PayeeEntity,
  ScheduleEntity,
} from '@myfinances/core/types/models';

import { getFixedEntryType } from './fixedEntries';
import type { FixedEntryType } from './fixedEntries';
import { getPendingOccurrences, getScheduleName } from './planning';
import type { PlanningTransaction } from './planning';

export type FixedMonthEntry = {
  id: string;
  date: string;
  name: string;
  amount: number;
  type: FixedEntryType;
  // Confirmed, posted but waiting for confirmation, or only projected.
  status: 'cleared' | 'uncleared' | 'projected' | 'late';
  account?: string | null;
  transactionId?: string;
  scheduleId?: string;
};

// Every fixed entry of a month, whether it was already confirmed or not. The
// current month also lists what was left behind.
export function getFixedMonthEntries({
  month,
  today,
  schedules,
  statuses,
  payees,
  posted,
}: {
  month: string;
  today: string;
  schedules: readonly ScheduleEntity[];
  statuses: ScheduleStatuses;
  payees: readonly PayeeEntity[];
  // Transactions that came from a schedule.
  posted: readonly PlanningTransaction[];
}): FixedMonthEntry[] {
  const isCurrent = month === monthUtils.getMonth(today);
  const byId = new Map(schedules.map(schedule => [schedule.id, schedule]));

  const confirmed = posted.flatMap(transaction => {
    const schedule = byId.get(transaction.schedule ?? '');
    const isDestination = !!transaction.transfer_acct && transaction.amount > 0;
    const isListed =
      monthUtils.getMonth(transaction.date) === month ||
      (isCurrent && !transaction.cleared && transaction.date < today);
    if (!schedule || isDestination || !isListed) {
      return [];
    }
    return {
      id: transaction.id,
      date: transaction.date,
      name: getScheduleName(schedule, payees),
      amount: transaction.amount,
      type: getFixedEntryType(schedule, payees),
      status: transaction.cleared ? 'cleared' : 'uncleared',
      account: transaction.account,
      transactionId: transaction.id,
    } satisfies FixedMonthEntry;
  });

  const end = `${monthUtils.addMonths(month, 1)}-01`;
  const projected = getPendingOccurrences(schedules, end).flatMap(
    ({ schedule, date }) => {
      const isPosted =
        date === schedule.next_date && statuses.get(schedule.id) === 'paid';
      const isListed =
        date < end &&
        (monthUtils.getMonth(date) === month || (isCurrent && date < today));
      if (isPosted || !isListed) {
        return [];
      }
      return {
        id: `${schedule.id}:${date}`,
        date,
        name: getScheduleName(schedule, payees),
        amount: getScheduledAmount(schedule._amount),
        type: getFixedEntryType(schedule, payees),
        status: date < today ? 'late' : 'projected',
        account: schedule._account,
        scheduleId: schedule.id,
      } satisfies FixedMonthEntry;
    },
  );

  return [...confirmed, ...projected].sort((left, right) =>
    left.date.localeCompare(right.date),
  );
}
