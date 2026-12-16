import { describe, expect, it } from 'vitest';

import { calculateMonthlyBalance } from './MonthlyBalancePage';

describe('calculateMonthlyBalance', () => {
  it('calculates income, expenses and net monthly balance', () => {
    expect(calculateMonthlyBalance(420000, -130000, 100000, -50000)).toEqual({
      income: 420000,
      expenses: 130000,
      transfersIn: 100000,
      transfersOut: 50000,
      net: 290000,
    });
  });

  it('allows a negative net balance', () => {
    expect(calculateMonthlyBalance(10000, -25000, 0, 0).net).toBe(-15000);
  });
});
