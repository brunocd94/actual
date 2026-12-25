import type {
  AccountEntity,
  CreditCardEntity,
  CreditCardInvoice,
  PayeeEntity,
  ScheduleEntity,
} from '@myfinances/core/types/models';

import {
  buildCalendarDays,
  buildForecast,
  buildTimeline,
  getCashAccountIds,
  getPaceOverrun,
  getSavingsRate,
} from './planning';

const accounts = [
  { id: 'cash', offbudget: 0, closed: 0 },
  { id: 'savings', offbudget: 0, closed: 0 },
  { id: 'ledger', offbudget: 0, closed: 0 },
] as AccountEntity[];
const cards = [
  {
    id: 'visa',
    name: 'Visa',
    card_account_id: 'ledger',
    closing_day: 1,
    due_day: 10,
  },
] as CreditCardEntity[];
const payees = [
  { id: 'to-savings', name: '', transfer_acct: 'savings' },
] as PayeeEntity[];

function fixed(
  id: string,
  account: string,
  amount: number,
  payee?: string,
): ScheduleEntity {
  const date = { start: '2026-01-05', frequency: 'monthly' as const };
  return {
    id,
    name: id,
    completed: false,
    tombstone: false,
    next_date: '2026-01-05',
    _account: account,
    _amount: amount,
    _payee: payee,
    _date: date,
    _conditions: [{ op: 'isapprox', field: 'date', value: date }],
  } as unknown as ScheduleEntity;
}

const invoice = {
  id: 'visa:2026-01-01',
  card_id: 'visa',
  closing_date: '2026-01-01',
  due_date: '2026-01-10',
  total_amount: 150,
  remaining_amount: 150,
} as CreditCardInvoice;

describe('getCashAccountIds', () => {
  it('leaves out what the home balance leaves out', () => {
    expect(
      getCashAccountIds(
        [
          ...accounts,
          { id: 'aside', closed: 0, include_in_total: 0 },
          { id: 'old', closed: 1 },
        ] as AccountEntity[],
        cards,
      ),
    ).toEqual(['cash', 'savings']);
  });
});

describe('buildForecast', () => {
  const months = buildForecast({
    today: '2026-01-02',
    monthCount: 3,
    balance: 1000,
    futureTransactions: [],
    accounts,
    cards,
    payees,
    schedules: [
      fixed('rent', 'cash', -600),
      fixed('streaming', 'ledger', -50),
      fixed('saving', 'cash', -100, 'to-savings'),
    ],
    invoices: [invoice],
  });

  it('adds fixed entries and invoices month by month', () => {
    expect(months.map(month => month.balance)).toEqual([250, -400, -1050]);
  });

  it('charges a fixed card expense when its invoice is due', () => {
    expect(months[0].items.map(item => item.name)).toEqual(['rent', 'Visa']);
    expect(months[1].items.map(item => [item.name, item.date])).toEqual([
      ['rent', '2026-02-05'],
      ['streaming', '2026-02-10'],
    ]);
  });
});

describe('buildCalendarDays', () => {
  it('adds up each day and keeps the events beside the movement', () => {
    const transaction = {
      account: 'cash',
      payee_name: null,
      transfer_acct: null,
      schedule: null,
    };
    const days = buildCalendarDays(
      [
        { ...transaction, id: 'salary', date: '2026-01-05', amount: 5000 },
        { ...transaction, id: 'rent', date: '2026-01-05', amount: -2000 },
      ],
      [
        {
          id: 'rent',
          date: '2026-01-05',
          kind: 'fixed',
          status: 'posted',
          name: 'Rent',
          amount: -2000,
        },
        {
          id: 'due',
          date: '2026-01-10',
          kind: 'due',
          status: 'pending',
          name: 'Visa',
          amount: -900,
        },
      ],
    );

    expect(days).toMatchObject([
      {
        date: '2026-01-05',
        income: 5000,
        expenses: 2000,
        transactions: [{ id: 'salary' }],
        events: [{ id: 'rent' }],
      },
      { date: '2026-01-10', income: 0, expenses: 0, events: [{ id: 'due' }] },
    ]);
  });
});

describe('buildTimeline', () => {
  it('lists closings, due dates and fixed entries in date order', () => {
    const events = buildTimeline({
      month: '2026-01',
      today: '2026-01-08',
      postedTransactions: [],
      cards,
      payees,
      schedules: [fixed('rent', 'cash', -600)],
      invoices: [invoice],
    });
    expect(events.map(event => [event.date, event.kind, event.status])).toEqual(
      [
        ['2026-01-01', 'closing', 'posted'],
        ['2026-01-05', 'fixed', 'overdue'],
        ['2026-01-10', 'due', 'pending'],
      ],
    );
  });
});

describe('buildTimeline status of a posted fixed entry', () => {
  const rent = fixed('rent', 'cash', -600);
  const posted = {
    id: 'posted',
    date: '2026-01-05',
    amount: -600,
    account: 'cash',
    payee_name: null,
    transfer_acct: null,
    schedule: 'rent',
  };
  const build = (cleared: boolean) =>
    buildTimeline({
      month: '2026-01',
      today: '2026-01-08',
      postedTransactions: [{ ...posted, cleared }],
      cards,
      payees,
      schedules: [rent],
      invoices: [],
      statuses: new Map([['rent', 'paid']]),
    }).map(event => [event.id, event.status]);

  it('follows whether its transaction is confirmed, listed only once', () => {
    expect(build(true)).toEqual([['posted', 'posted']]);
    expect(build(false)).toEqual([['posted', 'pending']]);
  });
});

describe('getPaceOverrun', () => {
  it('projects the spending pace to the end of the month', () => {
    expect(
      getPaceOverrun({ spent: 500, budgeted: 1000, today: '2026-01-10' }),
    ).toBe(550);
  });

  it('stays quiet early in the month or once the budget is used', () => {
    expect(
      getPaceOverrun({ spent: 500, budgeted: 1000, today: '2026-01-02' }),
    ).toBe(0);
    expect(
      getPaceOverrun({ spent: 1000, budgeted: 1000, today: '2026-01-10' }),
    ).toBe(0);
  });
});

describe('getSavingsRate', () => {
  it('is unknown without income', () => {
    expect(getSavingsRate(0, 100)).toBeNull();
    expect(getSavingsRate(1000, 750)).toBe(25);
  });
});
