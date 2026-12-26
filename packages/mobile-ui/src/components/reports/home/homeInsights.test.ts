import { describe, expect, it } from 'vitest';

import { getInstallmentsByMonth } from './homeInsights';

describe('getInstallmentsByMonth', () => {
  it('adds up the installments of later invoices', () => {
    const invoice = (month: string, due: string) => ({
      card_id: 'visa',
      period_start: `${month}-01`,
      closing_date: `${month}-28`,
      due_date: due,
    });
    const installment = (date: string, amount: number) => ({
      account: 'ledger',
      date,
      amount,
    });

    expect(
      getInstallmentsByMonth(
        [
          installment('2026-11-10', -100),
          installment('2026-12-10', -200),
          installment('2026-12-11', -50),
        ],
        [{ id: 'visa', card_account_id: 'ledger' }],
        [invoice('2026-11', '2026-12-05'), invoice('2026-12', '2027-01-05')],
        '2026-12',
      ),
    ).toEqual([{ month: '2027-01', amount: 250 }]);
  });
});
