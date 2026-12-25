import { describe, expect, it } from 'vitest';

import { getFreeToSpend, getInstallmentsByMonth } from './homeInsights';

describe('getFreeToSpend', () => {
  it('takes away what is still to leave, ignoring what is to come in', () => {
    expect(
      getFreeToSpend(1000, [
        { kind: 'invoice', amount: -300 },
        { kind: 'fixed', amount: -100 },
        { kind: 'transaction', amount: -50 },
        { kind: 'fixed', amount: 2000 },
      ]),
    ).toEqual({ invoices: 300, others: 150, free: 550 });
  });
});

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
