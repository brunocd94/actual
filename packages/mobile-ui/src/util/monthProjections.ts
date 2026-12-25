import * as monthUtils from '@myfinances/core/shared/months';

import { buildForecast } from './planning';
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
