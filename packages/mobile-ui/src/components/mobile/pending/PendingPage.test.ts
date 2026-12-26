import type { ScheduleStatusType } from '@myfinances/core/shared/schedules';
import type {
  CreditCardInvoice,
  ScheduleEntity,
} from '@myfinances/core/types/models';
import { describe, expect, it } from 'vitest';

import { getUnclearedToReview } from '#util/dueItems';

import { getPendingInvoices, getPendingSchedules } from './PendingPage';

describe('PendingPage', () => {
  it('returns late schedules and those due in the next 5 days', () => {
    const schedules = [
      { id: 'overdue', completed: false, next_date: '2026-12-10' },
      { id: 'due', completed: false, next_date: '2026-12-13' },
      { id: 'upcoming', completed: false, next_date: '2026-12-18' },
      { id: 'far', completed: false, next_date: '2026-12-19' },
      { id: 'paid', completed: false, next_date: '2026-12-10' },
      { id: 'completed', completed: true, next_date: '2026-12-10' },
    ] as ScheduleEntity[];
    const statuses = new Map([
      ['overdue', 'missed'],
      ['due', 'due'],
      ['upcoming', 'upcoming'],
      ['far', 'upcoming'],
      ['paid', 'paid'],
      ['completed', 'completed'],
    ] as const);
    const typedStatuses = statuses as unknown as Map<
      string,
      ScheduleStatusType
    >;

    expect(
      getPendingSchedules(schedules, typedStatuses, '2026-12-13').map(
        item => item.schedule.id,
      ),
    ).toEqual(['overdue', 'due', 'upcoming']);
  });

  it('returns unpaid invoices ordered by due date', () => {
    const invoices = [
      {
        id: 'later',
        due_date: '2026-12-21',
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
      { id: 'far', due_date: '2027-01-20', remaining_amount: 1000 },
    ] as CreditCardInvoice[];

    expect(
      getPendingInvoices(invoices, '2026-12-16').map(invoice => invoice.id),
    ).toEqual(['earlier', 'later']);
  });

  it('lists a transfer once and card charges to confirm', () => {
    const transactions = [
      { id: 'bill', account: 'bank', transfer_id: null },
      { id: 'out', account: 'bank', transfer_id: 'in' },
      { id: 'in', account: 'savings', transfer_id: 'out' },
      { id: 'purchase', account: 'card', transfer_id: null },
      { id: 'paid-in', account: 'card', transfer_id: 'paid-out' },
    ];

    expect(
      getUnclearedToReview(transactions, ['card']).map(item => item.id),
    ).toEqual(['bill', 'out', 'purchase']);
  });
});
