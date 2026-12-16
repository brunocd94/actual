import type { ScheduleEntity } from '@actual-app/core/types/models';
import { describe, expect, it } from 'vitest';

import { getFixedCardSchedules } from './FixedCardExpensesPage';

describe('getFixedCardSchedules', () => {
  it('filters active schedules for one card account', () => {
    const schedules = [
      {
        id: 'fixed-1',
        completed: false,
        tombstone: false,
        _account: 'card-a',
        next_date: '2026-12-20',
      },
      {
        id: 'fixed-2',
        completed: false,
        tombstone: false,
        _account: 'card-b',
        next_date: '2026-12-21',
      },
      {
        id: 'fixed-3',
        completed: true,
        tombstone: false,
        _account: 'card-a',
        next_date: '2026-12-22',
      },
    ] as ScheduleEntity[];

    expect(
      getFixedCardSchedules(schedules, 'card-a').map(item => item.id),
    ).toEqual(['fixed-1']);
  });
});
