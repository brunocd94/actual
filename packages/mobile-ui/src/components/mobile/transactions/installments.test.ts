import { describe, expect, it } from 'vitest';

import {
  addInstallmentMarker,
  getInstallmentLabel,
  getPurchaseInvoiceDates,
  parseInstallmentInfo,
  getInstallmentScheduleDates,
  splitInstallmentAmounts,
  stripInstallmentMetadata,
} from './installments';

describe('credit card installments', () => {
  it('adds and parses a stable installment marker', () => {
    const notes = addInstallmentMarker(
      'Eletrodoméstico #casa',
      'group-1',
      2,
      3,
    );

    expect(parseInstallmentInfo(notes)).toEqual({
      groupId: 'group-1',
      current: 2,
      total: 3,
    });
    expect(getInstallmentLabel(parseInstallmentInfo(notes))).toBe('(2/3)');
    expect(stripInstallmentMetadata(notes)).toBe('Eletrodoméstico #casa');
  });

  it('returns the closing and due dates for a purchase', () => {
    expect(getPurchaseInvoiceDates('2026-12-13', 22, 13)).toEqual({
      closingDate: '2026-12-22',
      dueDate: '2027-01-13',
    });
  });

  it('distributes cents to the last installment', () => {
    expect(splitInstallmentAmounts(10001, 3)).toEqual([3333, 3333, 3335]);
  });

  it('creates purchase and monthly closing dates for an installment plan', () => {
    expect(getInstallmentScheduleDates('2026-12-13', 10, 3)).toEqual([
      '2026-12-13',
      '2027-02-10',
      '2027-03-10',
    ]);
  });
});
