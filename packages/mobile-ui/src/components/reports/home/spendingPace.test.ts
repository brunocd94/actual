import { describe, expect, it } from 'vitest';

import { getSpendingPace } from './spendingPace';

describe('getSpendingPace', () => {
  it('adds up the last three months up to the same day', () => {
    expect(
      getSpendingPace(
        [
          { date: '2026-12-03', amount: -100 },
          { date: '2026-11-03', amount: -80 },
          { date: '2026-11-20', amount: -500 },
          { date: '2026-10-03', amount: -900 },
          { date: '2026-09-03', amount: -700 },
        ],
        '2026-12-10',
      ),
    ).toEqual([
      { month: '2026-12', amount: 100 },
      { month: '2026-11', amount: 80 },
      { month: '2026-10', amount: 900 },
    ]);
  });
});
