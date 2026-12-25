import { getScheduleOccurrenceMatchStartDate } from '@myfinances/core/shared/schedules';
import type { ScheduleEntity } from '@myfinances/core/types/models';

export type WaitingTransaction = {
  id: string;
  date: string;
  account: string;
  schedule: string;
};

// The transaction already posted for the next occurrence of a fixed entry that
// is still to be confirmed.
export function getWaitingTransaction(
  schedule: ScheduleEntity,
  uncleared: readonly WaitingTransaction[],
): WaitingTransaction | undefined {
  if (!schedule.next_date) {
    return undefined;
  }
  const start = getScheduleOccurrenceMatchStartDate(
    schedule,
    schedule.next_date,
  );
  return uncleared.find(
    transaction =>
      transaction.schedule === schedule.id && transaction.date >= start,
  );
}
