import type {
  PayeeEntity,
  ScheduleEntity,
} from '@actual-app/core/types/models';
import { describe, expect, it } from 'vitest';

import {
  buildFixedDateConfig,
  getFixedEntryType,
  getFixedSchedules,
  getMonthlyAmount,
} from './fixedEntries';

function schedule(fields: Partial<ScheduleEntity>): ScheduleEntity {
  return {
    completed: false,
    tombstone: false,
    _amount: -12000,
    _date: { start: '2026-01-05', frequency: 'monthly' },
    ...fields,
  } as ScheduleEntity;
}

describe('fixed entries', () => {
  it('keeps active recurring schedules, soonest first', () => {
    const result = getFixedSchedules([
      schedule({ id: 'late', next_date: '2026-03-01' }),
      schedule({ id: 'once', _date: '2026-02-01' }),
      schedule({ id: 'done', completed: true }),
      schedule({ id: 'soon', next_date: '2026-02-01' }),
    ]);

    expect(result.map(item => item.id)).toEqual(['soon', 'late']);
  });

  it('classifies by payee and amount sign', () => {
    const payees = [{ id: 'to-savings', transfer_acct: 'savings' }];
    const type = (fields: Partial<ScheduleEntity>) =>
      getFixedEntryType(schedule(fields), payees as PayeeEntity[]);

    expect(type({ _payee: 'to-savings' })).toBe('transfer');
    expect(type({ _amount: 5000 })).toBe('income');
    expect(type({ _amount: -5000 })).toBe('expense');
  });

  it('converts each frequency to a monthly amount', () => {
    const monthly = (frequency: 'weekly' | 'monthly' | 'yearly') =>
      getMonthlyAmount(schedule({ _date: { start: '2026-01-05', frequency } }));

    expect(monthly('weekly')).toBe(52000);
    expect(monthly('monthly')).toBe(12000);
    expect(monthly('yearly')).toBe(1000);
  });

  it('uses the last day of the month for the 31st', () => {
    expect(
      buildFixedDateConfig({ start: '2026-01-31', frequency: 'monthly' })
        .patterns,
    ).toEqual([{ type: 'day', value: -1 }]);
  });

  it('keeps the previous recurrence when nothing about it changed', () => {
    const previous = {
      start: '2026-01-05',
      frequency: 'monthly' as const,
      interval: 2,
    };

    expect(
      buildFixedDateConfig({
        start: '2026-03-05',
        frequency: 'monthly',
        previous,
        previousNextDate: '2026-03-05',
      }),
    ).toBe(previous);
  });
});
