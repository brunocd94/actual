import type { ScheduleEntity } from '@myfinances/core/types/models';
import { describe, expect, it } from 'vitest';

import { getFixedMonthEntries } from './fixedMonth';

const rent = {
  id: 'rent',
  name: 'Aluguel',
  completed: false,
  tombstone: false,
  next_date: '2026-04-10',
  _account: 'bank',
  _amount: -1000,
  _date: { frequency: 'monthly', start: '2026-01-10' },
  _conditions: [
    {
      op: 'isapprox',
      field: 'date',
      value: { frequency: 'monthly', start: '2026-01-10', patterns: [] },
    },
    { op: 'is', field: 'amount', value: -1000 },
  ],
} as unknown as ScheduleEntity;

const march = {
  id: 'posted',
  date: '2026-03-10',
  amount: -1000,
  account: 'bank',
  schedule: 'rent',
  payee_name: null,
  transfer_acct: null,
};

function list(month: string, cleared: boolean) {
  return getFixedMonthEntries({
    month,
    today: '2026-03-20',
    schedules: [rent],
    statuses: new Map(),
    payees: [],
    posted: [{ ...march, cleared }],
  }).map(entry => [entry.date, entry.status]);
}

describe('getFixedMonthEntries', () => {
  it('lists what was confirmed in the month', () => {
    expect(list('2026-03', true)).toEqual([['2026-03-10', 'cleared']]);
  });

  it('keeps what was posted but not confirmed', () => {
    expect(list('2026-03', false)).toEqual([['2026-03-10', 'uncleared']]);
  });

  it('projects the entries of a later month', () => {
    expect(list('2026-05', true)).toEqual([['2026-05-10', 'projected']]);
  });
});
