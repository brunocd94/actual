import * as monthUtils from '@myfinances/core/shared/months';
import {
  extractScheduleConds,
  getOccurrencesBetween,
  getScheduledAmount,
} from '@myfinances/core/shared/schedules';
import type { ScheduleStatuses } from '@myfinances/core/shared/schedules';
import type {
  AccountEntity,
  CreditCardEntity,
  CreditCardInvoice,
  PayeeEntity,
  ScheduleEntity,
} from '@myfinances/core/types/models';

import { getPurchaseInvoiceDates } from '#components/mobile/transactions/installments';

import { getFixedSchedules } from './fixedEntries';

export type PlanningTransaction = {
  id: string;
  date: string;
  amount: number;
  account: string;
  payee_name: string | null;
  transfer_acct: string | null;
  schedule: string | null;
  notes?: string | null;
  cleared?: boolean;
};

type Money = {
  accounts: readonly AccountEntity[];
  cards: readonly CreditCardEntity[];
  payees: readonly PayeeEntity[];
  schedules: readonly ScheduleEntity[];
  invoices: readonly CreditCardInvoice[];
  statuses?: ScheduleStatuses;
};

// The accounts of the home screen balance: open, shown in totals and holding
// money. Card ledgers are covered by invoices.
export function getCashAccountIds(
  accounts: readonly AccountEntity[],
  cards: readonly CreditCardEntity[],
): string[] {
  const ledgers = new Set(cards.map(card => card.card_account_id));
  return accounts
    .filter(
      account =>
        !account.closed &&
        account.include_in_total !== 0 &&
        !ledgers.has(account.id),
    )
    .map(account => account.id);
}

// Occurrences of fixed entries that were not posted yet, before `end`. One
// that already has its transaction, confirmed or not, is left to it.
export function getPendingOccurrences(
  schedules: readonly ScheduleEntity[],
  end: string,
  statuses?: ScheduleStatuses,
) {
  return getFixedSchedules(schedules).flatMap(schedule => {
    const dateCond = extractScheduleConds(schedule._conditions ?? []).date;
    if (!dateCond || !schedule.next_date) {
      return [];
    }
    const isPosted = statuses?.get(schedule.id) === 'paid';
    return getOccurrencesBetween(dateCond, schedule.next_date, end)
      .filter(date => !(isPosted && date === schedule.next_date))
      .map(date => ({ schedule, date }));
  });
}

export function getScheduleName(
  schedule: ScheduleEntity,
  payees: readonly PayeeEntity[],
) {
  return (
    schedule.name ||
    payees.find(payee => payee.id === schedule._payee)?.name ||
    ''
  );
}

export type ForecastItem = {
  id: string;
  kind: 'fixed' | 'invoice' | 'transaction';
  date: string;
  name: string;
  amount: number;
};

export type ForecastMonth = {
  month: string;
  inflow: number;
  outflow: number;
  balance: number;
  items: ForecastItem[];
};

export function buildForecast({
  today,
  monthCount,
  balance,
  futureTransactions,
  accounts,
  cards,
  payees,
  schedules,
  invoices,
  statuses,
}: Money & {
  today: string;
  monthCount: number;
  balance: number;
  // Transactions of cash accounts dated after today.
  futureTransactions: readonly PlanningTransaction[];
}): ForecastMonth[] {
  const firstMonth = monthUtils.getMonth(today);
  const months = Array.from({ length: monthCount }, (_, index) =>
    monthUtils.addMonths(firstMonth, index),
  );
  const end = `${monthUtils.addMonths(firstMonth, monthCount)}-01`;
  const cash = new Set(getCashAccountIds(accounts, cards));
  const items: ForecastItem[] = [];

  for (const transaction of futureTransactions) {
    // Moving money between cash accounts does not change the total.
    if (transaction.transfer_acct && cash.has(transaction.transfer_acct)) {
      continue;
    }
    items.push({
      id: transaction.id,
      kind: 'transaction',
      date: transaction.date,
      name: transaction.payee_name ?? '',
      amount: transaction.amount,
    });
  }

  // Cards paid by an account left out of the balance are left out with it, and
  // so are deleted cards.
  const skippedCards = new Set(
    cards
      .filter(
        card =>
          card.tombstone || (card.account_id && !cash.has(card.account_id)),
      )
      .map(card => card.id),
  );
  for (const invoice of invoices) {
    if (skippedCards.has(invoice.card_id)) {
      continue;
    }
    const amount =
      invoice.remaining_amount +
      (invoice.projected_amount ?? 0) -
      (invoice.scheduled_amount ?? 0);
    if (amount > 0) {
      items.push({
        id: invoice.id,
        kind: 'invoice',
        date: invoice.due_date,
        name: cards.find(card => card.id === invoice.card_id)?.name ?? '',
        amount: -amount,
      });
    }
  }

  for (const { schedule, date } of getPendingOccurrences(
    schedules,
    end,
    statuses,
  )) {
    const amount = getScheduledAmount(schedule._amount);
    const destination = payees.find(
      payee => payee.id === schedule._payee,
    )?.transfer_acct;
    const item = {
      id: `${schedule.id}:${date}`,
      kind: 'fixed' as const,
      name: getScheduleName(schedule, payees),
    };
    const card = cards.find(c => c.card_account_id === schedule._account);

    if (card) {
      if (skippedCards.has(card.id)) {
        continue;
      }
      const { dueDate } = getPurchaseInvoiceDates(
        date,
        card.closing_day,
        card.due_day,
      );
      items.push({ ...item, date: dueDate, amount });
    } else if (cash.has(schedule._account)) {
      // Payments to a card are already counted through its invoices.
      const isInternal =
        destination != null &&
        (cash.has(destination) ||
          cards.some(c => c.card_account_id === destination));
      if (!isInternal) {
        items.push({ ...item, date, amount });
      }
    } else if (destination && cash.has(destination)) {
      items.push({ ...item, date, amount: -amount });
    }
  }

  let runningBalance = balance;
  return months.map(month => {
    const monthItems = items
      .filter(item => {
        const itemMonth = monthUtils.getMonth(item.date);
        // Overdue items still have to be paid: count them now.
        return month === firstMonth ? itemMonth <= month : itemMonth === month;
      })
      .sort((left, right) => left.date.localeCompare(right.date));
    let inflow = 0;
    let outflow = 0;
    for (const item of monthItems) {
      if (item.amount > 0) {
        inflow += item.amount;
      } else {
        outflow += item.amount;
      }
    }
    runningBalance += inflow + outflow;
    return {
      month,
      inflow,
      outflow,
      balance: runningBalance,
      items: monthItems,
    };
  });
}

export type TimelineEvent = {
  id: string;
  date: string;
  kind: 'closing' | 'due' | 'fixed';
  status: 'posted' | 'pending' | 'overdue' | 'paid';
  name: string;
  amount: number;
};

export function buildTimeline({
  month,
  today,
  postedTransactions,
  cards,
  payees,
  schedules,
  invoices,
  statuses,
}: Omit<Money, 'accounts'> & {
  month: string;
  today: string;
  // Transactions of the month that came from a schedule.
  postedTransactions: readonly PlanningTransaction[];
}): TimelineEvent[] {
  const events: TimelineEvent[] = [];
  const isInMonth = (date: string) => monthUtils.getMonth(date) === month;

  for (const invoice of invoices) {
    const expected = invoice.projected_amount ?? 0;
    const total = invoice.total_amount + expected;
    const remaining = invoice.remaining_amount + expected;
    if (total <= 0) {
      continue;
    }
    const name = cards.find(card => card.id === invoice.card_id)?.name ?? '';
    if (isInMonth(invoice.closing_date)) {
      events.push({
        id: `closing:${invoice.id}`,
        date: invoice.closing_date,
        kind: 'closing',
        status: invoice.closing_date < today ? 'posted' : 'pending',
        name,
        amount: -total,
      });
    }
    if (isInMonth(invoice.due_date)) {
      const isPaid = remaining === 0;
      events.push({
        id: `due:${invoice.id}`,
        date: invoice.due_date,
        kind: 'due',
        status: isPaid
          ? 'paid'
          : invoice.due_date < today
            ? 'overdue'
            : 'pending',
        name,
        amount: -(isPaid ? total : remaining),
      });
    }
  }

  const fixedIds = new Set(getFixedSchedules(schedules).map(item => item.id));
  for (const transaction of postedTransactions) {
    if (transaction.schedule && fixedIds.has(transaction.schedule)) {
      const schedule = schedules.find(item => item.id === transaction.schedule);
      events.push({
        id: transaction.id,
        date: transaction.date,
        kind: 'fixed',
        // The same answer the transaction itself gives.
        status: transaction.cleared === false ? 'pending' : 'posted',
        name: schedule ? getScheduleName(schedule, payees) : '',
        amount: transaction.amount,
      });
    }
  }

  const end = `${monthUtils.addMonths(month, 1)}-01`;
  for (const { schedule, date } of getPendingOccurrences(
    schedules,
    end,
    statuses,
  )) {
    if (isInMonth(date)) {
      events.push({
        id: `${schedule.id}:${date}`,
        date,
        kind: 'fixed',
        status: date < today ? 'overdue' : 'pending',
        name: getScheduleName(schedule, payees),
        amount: getScheduledAmount(schedule._amount),
      });
    }
  }

  return events.sort((left, right) => left.date.localeCompare(right.date));
}

export type CalendarDay = {
  date: string;
  income: number;
  expenses: number;
  // Entries of the day not confirmed yet.
  expectedIncome: number;
  expectedExpenses: number;
  // Movement of the day that no event already shows.
  transactions: PlanningTransaction[];
  events: TimelineEvent[];
};

// One entry for each day of the month with money moving or something due.
export function buildCalendarDays(
  transactions: readonly PlanningTransaction[],
  events: readonly TimelineEvent[],
): CalendarDay[] {
  const dates = [...transactions, ...events].map(item => item.date);
  const eventIds = new Set(events.map(event => event.id));

  return [...new Set(dates)].sort().map(date => {
    const ofDay = transactions.filter(item => item.date === date);
    const confirmed = ofDay.filter(item => item.cleared !== false);
    const expected = ofDay.filter(item => item.cleared === false);
    const sumIn = (items: PlanningTransaction[]) =>
      items.reduce((sum, item) => sum + Math.max(0, item.amount), 0);
    const sumOut = (items: PlanningTransaction[]) =>
      items.reduce((sum, item) => sum - Math.min(0, item.amount), 0);
    return {
      date,
      income: sumIn(confirmed),
      expenses: sumOut(confirmed),
      expectedIncome: sumIn(expected),
      expectedExpenses: sumOut(expected),
      transactions: ofDay.filter(item => !eventIds.has(item.id)),
      events: events.filter(event => event.date === date),
    };
  });
}

// How much a category will exceed its budget if spending keeps the same pace.
export function getPaceOverrun({
  spent,
  budgeted,
  today,
}: {
  spent: number;
  budgeted: number;
  today: string;
}): number {
  const day = Number(today.slice(8, 10));
  // Too early to tell, or already over (the bar says so).
  if (day < 5 || spent <= 0 || spent >= budgeted) {
    return 0;
  }
  const daysInMonth = Number(monthUtils.lastDayOfMonth(today).slice(8, 10));
  return Math.max(0, Math.round((spent / day) * daysInMonth) - budgeted);
}

export function getSavingsRate(income: number, spent: number): number | null {
  return income > 0 ? Math.round(((income - spent) / income) * 100) : null;
}
