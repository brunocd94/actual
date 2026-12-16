import { describe, expect, it } from 'vitest';

import {
  calculateInstallmentPlan,
  calculatePercentage,
} from './FinancialCalculatorPage';

describe('financial calculator', () => {
  it('allocates cents to the last installment', () => {
    expect(calculateInstallmentPlan(10001, 3)).toEqual([3333, 3333, 3335]);
  });

  it('calculates a percentage in integer cents', () => {
    expect(calculatePercentage(10000, 10)).toBe(1000);
  });
});
