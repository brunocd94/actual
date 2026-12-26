import * as monthUtils from '@myfinances/core/shared/months';
import { getScheduledAmount } from '@myfinances/core/shared/schedules';
import type { ScheduleStatuses } from '@myfinances/core/shared/schedules';

import { getPurchaseInvoiceDates } from '#components/mobile/transactions/installments';

import { buildForecast, getPendingOccurrences } from './planning';
import type { PlanningTransaction } from './planning';

type Money = Pick<
  Parameters<typeof buildForecast>[0],
  'accounts' | 'cards' | 'payees' | 'schedules' | 'invoices'
>;

export type MonthProjection = { income: number; expenses: number };

// What is expected in each month on top of what was already confirmed:
// unconfirmed entries, fixed entries not posted yet and the charges expected on
// card invoices. What is late counts in the current month.
export function getMonthProjections({
  months,
  today,
  unconfirmed,
  accounts,
  cards,
  invoices,
  ...data
}: Money & {
  months: readonly string[];
  today: string;
  // Entries of the accounts not confirmed yet.
  unconfirmed: readonly PlanningTransaction[];
}): MonthProjection[] {
  const currentMonth = monthUtils.getMonth(today);
  const last = months.reduce(
    (latest, month) => (month > latest ? month : latest),
    currentMonth,
  );
  const ledgers = new Set(cards.map(card => card.card_account_id));
  // The same accounts as the income and expense totals.
  const budgetAccounts = accounts.filter(account => !account.offbudget);
  const budgetIds = new Set(budgetAccounts.map(account => account.id));

  const forecast = buildForecast({
    ...data,
    cards,
    today,
    monthCount: monthUtils.differenceInCalendarMonths(last, currentMonth) + 1,
    balance: 0,
    accounts: budgetAccounts.map(account => ({
      ...account,
      include_in_total: 1 as const,
    })),
    // Card purchases come through the invoices and transfers only move money.
    futureTransactions: unconfirmed.filter(
      transaction =>
        !transaction.transfer_acct &&
        budgetIds.has(transaction.account) &&
        !ledgers.has(transaction.account),
    ),
    // What is already owed is part of the confirmed expenses.
    invoices: invoices.map(invoice => ({
      ...invoice,
      remaining_amount: 0,
      scheduled_amount: 0,
    })),
  });

  return months.map(month => {
    const found = forecast.find(item => item.month === month);
    return {
      income: found?.inflow ?? 0,
      expenses: found ? Math.abs(found.outflow) : 0,
    };
  });
}

// The income or expenses of the fixed entries of a month not posted yet, by
// category. On a card they count when the invoice falls due.
export function getFixedCategoryEntries({
  type,
  month,
  today,
  accounts,
  cards,
  schedules,
  ...data
}: Omit<Money, 'invoices'> & {
  type: 'income' | 'expense';
  month: string;
  today: string;
  statuses?: Parameters<typeof buildForecast>[0]['statuses'];
}) {
  const currentMonth = monthUtils.getMonth(today);
  const ahead = monthUtils.differenceInCalendarMonths(month, currentMonth);
  const forecast = buildForecast({
    ...data,
    cards,
    schedules,
    today,
    monthCount: Math.max(0, ahead) + 1,
    balance: 0,
    accounts: accounts
      .filter(account => !account.offbudget)
      .map(account => ({ ...account, include_in_total: 1 as const })),
    futureTransactions: [],
    invoices: [],
  });
  const byId = new Map(schedules.map(schedule => [schedule.id, schedule]));

  return forecast.flatMap(found =>
    found.items.flatMap(item => {
      const schedule = byId.get(item.id.split(':')[0]);
      if (!schedule || found.month !== month) {
        return [];
      }
      if (type === 'income' ? item.amount <= 0 : item.amount >= 0) {
        return [];
      }
      const category = schedule._actions?.find(
        action => action.op === 'set' && action.field === 'category',
      )?.value;

      return {
        amount: item.amount,
        category: typeof category === 'string' ? category : null,
      };
    }),
  );
}

// What the fixed entries not posted yet will add to or take from each account
// by the end of a month. A fixed entry on a card weighs on the account that
// pays it, when the invoice falls due.
export function getFixedBalanceByAccount({
  month,
  today,
  schedules,
  statuses,
  cards,
  payees,
}: Pick<Money, 'schedules' | 'cards' | 'payees'> & {
  month: string;
  today: string;
  statuses?: ScheduleStatuses;
}) {
  const changes = new Map<string, number>();
  // A month already over has nothing left to happen.
  if (month < monthUtils.getMonth(today)) {
    return changes;
  }
  const monthEnd = monthUtils.lastDayOfMonth(month);
  const end = `${monthUtils.addMonths(month, 1)}-01`;
  const add = (account: string, amount: number) =>
    changes.set(account, (changes.get(account) ?? 0) + amount);

  for (const { schedule, date } of getPendingOccurrences(
    schedules,
    end,
    statuses,
  )) {
    const amount = getScheduledAmount(schedule._amount);
    const card = cards.find(c => c.card_account_id === schedule._account);
    if (card) {
      const { dueDate } = getPurchaseInvoiceDates(
        date,
        card.closing_day,
        card.due_day,
      );
      if (card.account_id && !card.tombstone && dueDate <= monthEnd) {
        add(card.account_id, amount);
      }
      continue;
    }
    const destination = payees.find(
      payee => payee.id === schedule._payee,
    )?.transfer_acct;
    // Paying a card is already counted through its invoices.
    const isCardPayment = cards.some(c => c.card_account_id === destination);
    if (date <= monthEnd && !isCardPayment) {
      add(schedule._account, amount);
      if (destination) {
        add(destination, -amount);
      }
    }
  }

  return changes;
}
