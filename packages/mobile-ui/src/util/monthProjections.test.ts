import type {
  AccountEntity,
  CreditCardEntity,
  CreditCardInvoice,
} from '@myfinances/core/types/models';

import { getMonthProjections } from './monthProjections';
import type { PlanningTransaction } from './planning';

const account = { id: 'bank', closed: 0, offbudget: 0 } as AccountEntity;
const card = {
  id: 'card',
  card_account_id: 'ledger',
  account_id: 'bank',
  closing_day: 20,
  due_day: 28,
} as CreditCardEntity;

function entry(
  id: string,
  date: string,
  amount: number,
  extra: Partial<PlanningTransaction> = {},
): PlanningTransaction {
  return {
    id,
    date,
    amount,
    account: 'bank',
    payee_name: null,
    transfer_acct: null,
    schedule: null,
    ...extra,
  };
}

const base = {
  today: '2026-12-10',
  accounts: [account],
  cards: [card],
  payees: [],
  schedules: [],
  invoices: [],
};

describe('getMonthProjections', () => {
  it('adds unconfirmed entries to their months, late ones to the current', () => {
    expect(
      getMonthProjections({
        ...base,
        months: ['2026-11', '2026-12', '2027-01'],
        unconfirmed: [
          entry('late', '2026-11-05', -100),
          entry('salary', '2026-12-30', 500),
          entry('rent', '2027-01-05', -300),
          entry('transfer', '2027-01-05', -900, { transfer_acct: 'other' }),
          entry('purchase', '2027-01-05', -700, { account: 'ledger' }),
          entry('house', '2027-01-05', -800, { account: 'offbudget' }),
        ],
      }),
    ).toEqual([
      { income: 0, expenses: 0 },
      { income: 500, expenses: 100 },
      { income: 0, expenses: 300 },
    ]);
  });

  it('takes only the expected part of card invoices', () => {
    const invoice = {
      id: 'card:2026-12-20',
      card_id: 'card',
      closing_date: '2026-12-20',
      due_date: '2026-12-28',
      total_amount: 1000,
      remaining_amount: 1000,
      projected_amount: 250,
    } as CreditCardInvoice;

    expect(
      getMonthProjections({
        ...base,
        months: ['2026-12'],
        invoices: [invoice],
        unconfirmed: [],
      }),
    ).toEqual([{ income: 0, expenses: 250 }]);
  });
});
