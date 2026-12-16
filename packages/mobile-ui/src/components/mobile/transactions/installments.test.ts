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

  it('distributes 10001 cents across three installments without losing cents', () => {
    expect(splitInstallmentAmounts(10001, 3)).toEqual([3333, 3333, 3335]);
  });

  it('places closing dates from the purchase month without skipping a month', () => {
    expect(getInstallmentScheduleDates('2026-01-31', 31, 4)).toEqual([
      '2026-01-31',
      '2026-02-28',
      '2026-03-31',
      '2026-04-30',
    ]);
  });

  it('rejects invalid installment totals and counts', () => {
    expect(() => splitInstallmentAmounts(-100, 3)).toThrow(
      'Total must be a non-negative integer amount',
    );
    expect(() => splitInstallmentAmounts(100, 0)).toThrow(
      'Installments must be a positive integer',
    );
  });

  it('preserves an individual sibling marker when editing only one installment', () => {
    const original = addInstallmentMarker(
      'Notebook',
      'group-2',
      2,
      4,
    );
    expect(parseInstallmentInfo(original)).toEqual({
      groupId: 'group-2',
      current: 2,
      total: 4,
    });
  });

  it('keeps all sibling markers stable when editing the full plan', () => {
    const siblings = [1, 2, 3, 4].map(current =>
      addInstallmentMarker('Notebook', 'group-2', current, 4),
    );
    expect(siblings.map(note => parseInstallmentInfo(note))).toEqual([
      { groupId: 'group-2', current: 1, total: 4 },
      { groupId: 'group-2', current: 2, total: 4 },
      { groupId: 'group-2', current: 3, total: 4 },
      { groupId: 'group-2', current: 4, total: 4 },
    ]);
  });
});
