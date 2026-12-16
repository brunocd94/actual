import type { ScheduleStatusType } from '@actual-app/core/shared/schedules';
import type {
  CreditCardInvoice,
  ScheduleEntity,
} from '@actual-app/core/types/models';
import { describe, expect, it } from 'vitest';

import { getPendingInvoices, getPendingSchedules } from './PendingPage';

describe('PendingPage', () => {
  it('returns only missed, due and upcoming schedules', () => {
    const schedules = [
      { id: 'overdue', completed: false, next_date: '2026-12-10' },
      { id: 'due', completed: false, next_date: '2026-12-13' },
      { id: 'upcoming', completed: false, next_date: '2026-12-20' },
      { id: 'paid', completed: false, next_date: '2026-12-10' },
      { id: 'completed', completed: true, next_date: '2026-12-10' },
    ] as ScheduleEntity[];
    const statuses = new Map([
      ['overdue', 'missed'],
      ['due', 'due'],
      ['upcoming', 'upcoming'],
      ['paid', 'paid'],
      ['completed', 'completed'],
    ] as const);
    const typedStatuses = statuses as unknown as Map<
      string,
      ScheduleStatusType
    >;

    expect(
      getPendingSchedules(schedules, typedStatuses).map(
        item => item.schedule.id,
      ),
    ).toEqual(['overdue', 'due', 'upcoming']);
  });

  it('returns unpaid invoices ordered by due date', () => {
    const invoices = [
      {
        id: 'later',
        due_date: '2027-01-20',
        remaining_amount: 1000,
      },
      {
        id: 'paid',
        due_date: '2026-12-20',
        remaining_amount: 0,
      },
      {
        id: 'earlier',
        due_date: '2026-12-20',
        remaining_amount: 5000,
      },
    ] as CreditCardInvoice[];

    expect(getPendingInvoices(invoices).map(invoice => invoice.id)).toEqual([
      'earlier',
      'later',
    ]);
  });
});
