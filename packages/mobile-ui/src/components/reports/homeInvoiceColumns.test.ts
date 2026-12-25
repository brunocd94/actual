import { describe, expect, it } from 'vitest';

import { getCurrentDueMonth, getInvoiceColumns } from './homeInvoiceColumns';

describe('getCurrentDueMonth', () => {
  const card = { closing_day: 1, due_day: 10 };

  it('is when the invoice open today falls due', () => {
    expect(getCurrentDueMonth([card], '2026-12', '2026-12-25')).toBe('2027-01');
  });

  it('keeps the same distance on another month', () => {
    expect(getCurrentDueMonth([card], '2026-10', '2026-12-25')).toBe('2026-11');
  });

  it('is the month itself without cards', () => {
    expect(getCurrentDueMonth([], '2026-12', '2026-12-25')).toBe('2026-12');
  });
});

describe('getInvoiceColumns', () => {
  it('always covers three months in a row', () => {
    const invoice = (
      due_date: string,
      remaining_amount: number,
      total_amount: number,
    ) => ({ due_date, remaining_amount, total_amount });

    expect(
      getInvoiceColumns(
        [
          invoice('2026-12-10', 0, 300),
          invoice('2027-01-10', 200, 250),
          invoice('2027-01-15', 100, 100),
          invoice('2027-03-10', 900, 900),
        ],
        '2027-01',
      ),
    ).toEqual({
      past: { month: '2026-12', total: 300 },
      current: { month: '2027-01', total: 300 },
      future: { month: '2027-02', total: 0 },
    });
  });
});
