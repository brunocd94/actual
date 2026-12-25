import { describe, expect, it } from 'vitest';

import { getSpendingPace } from './spendingPace';

describe('getSpendingPace', () => {
  it('compares both months up to the same day', () => {
    expect(
      getSpendingPace(
        [
          { date: '2026-12-03', amount: -100 },
          { date: '2026-11-03', amount: -80 },
          { date: '2026-11-20', amount: -500 },
          { date: '2026-10-03', amount: -900 },
        ],
        '2026-12-10',
      ),
    ).toEqual({ current: 100, previous: 80 });
  });
});
