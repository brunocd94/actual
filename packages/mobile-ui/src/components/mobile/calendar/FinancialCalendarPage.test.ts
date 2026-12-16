import type { TransactionEntity } from '@actual-app/core/types/models';
import { describe, expect, it } from 'vitest';

import { buildCalendarDays } from './FinancialCalendarPage';

describe('buildCalendarDays', () => {
  it('groups income, expenses and invoice due dates by day', () => {
    const transactions = [
      { id: 'income', date: '2026-12-13', amount: 500000 },
      { id: 'expense', date: '2026-12-13', amount: -12000 },
    ] as TransactionEntity[];

    const days = buildCalendarDays('2026-12', transactions, [
      { due_date: '2026-12-20', remaining_amount: 8800 },
    ]);
    const current = days.find(day => day.date === '2026-12-13');
    const due = days.find(day => day.date === '2026-12-20');

    expect(current).toMatchObject({ income: 500000, expenses: 12000 });
    expect(due?.invoices).toBe(8800);
  });
});
