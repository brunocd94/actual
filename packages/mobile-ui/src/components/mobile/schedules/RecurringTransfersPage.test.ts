import type { ScheduleEntity } from '@actual-app/core/types/models';
import { describe, expect, it } from 'vitest';

import { getRecurringTransfers } from './RecurringTransfersPage';

describe('getRecurringTransfers', () => {
  it('returns recurring schedules linked to transfer payees', () => {
    const schedules = [
      {
        id: 'transfer',
        completed: false,
        tombstone: false,
        _payee: 'payee-transfer',
        next_date: '2026-12-20',
      },
      {
        id: 'expense',
        completed: false,
        tombstone: false,
        _payee: 'payee-expense',
        next_date: '2026-12-21',
      },
    ] as ScheduleEntity[];

    expect(
      getRecurringTransfers(schedules, new Set(['payee-transfer'])).map(
        item => item.id,
      ),
    ).toEqual(['transfer']);
  });
});
