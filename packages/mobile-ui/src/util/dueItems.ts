import * as monthUtils from '@myfinances/core/shared/months';
import { getScheduledAmount } from '@myfinances/core/shared/schedules';
import type { ScheduleStatuses } from '@myfinances/core/shared/schedules';
import type {
  CreditCardEntity,
  CreditCardInvoice,
  PayeeEntity,
  ScheduleEntity,
} from '@myfinances/core/types/models';

import { stripInstallmentMetadata } from '#components/mobile/transactions/installments';

import { getPendingOccurrences, getScheduleName } from './planning';

// How far ahead something counts as about to be due.
export const DAYS_AHEAD = 5;

export type UnclearedTransaction = {
  id: string;
  date: string;
  amount: number;
  account: string;
  notes: string | null;
  transfer_id: string | null;
  transfer_acct?: string | null;
  payee_name: string | null;
};

// A card charge waits here to be confirmed; a transfer between two listed
// accounts, such as an invoice payment, shows only once.
export function getUnclearedToReview<
  T extends Pick<UnclearedTransaction, 'id' | 'account' | 'transfer_id'>,
>(transactions: readonly T[], cardAccountIds: readonly string[]) {
  // The card side of a transfer is the same money as the paying side.
  const listed = transactions.filter(
    transaction =>
      !transaction.transfer_id || !cardAccountIds.includes(transaction.account),
  );
  const ids = new Set(listed.map(transaction => transaction.id));
  const shown = new Set<string>();
  return listed.filter(transaction => {
    if (transaction.transfer_id && ids.has(transaction.transfer_id)) {
      if (shown.has(transaction.transfer_id)) {
        return false;
      }
    }
    shown.add(transaction.id);
    return true;
  });
}

export type DueItem = {
  key: string;
  date: string;
  amount: number;
  account?: string | null;
  // The other account of a transfer.
  transferTo?: string | null;
  name: string;
} & (
  | { kind: 'transaction'; transactionId: string }
  | { kind: 'fixed'; scheduleId: string }
  | { kind: 'invoice'; card: CreditCardEntity }
);

// Everything not settled that is late or due in the next days: entries not
// confirmed, fixed entries not posted and card invoices still to pay.
export function getDueItems({
  today,
  uncleared,
  schedules,
  statuses,
  payees,
  cards,
  invoices,
  days = DAYS_AHEAD,
}: {
  today: string;
  days?: number;
  uncleared: readonly UnclearedTransaction[];
  schedules: readonly ScheduleEntity[];
  statuses?: ScheduleStatuses;
  payees: readonly PayeeEntity[];
  cards: readonly CreditCardEntity[];
  invoices: readonly CreditCardInvoice[];
}) {
  const limit = monthUtils.addDays(today, days);
  const ledgers = cards.flatMap(card =>
    card.card_account_id ? [card.card_account_id] : [],
  );

  const entries = getUnclearedToReview(uncleared, ledgers)
    // A card charge ahead of its date is due with its invoice.
    .filter(
      item =>
        item.date <= limit &&
        (item.date < today || !ledgers.includes(item.account)),
    )
    .map(
      item =>
        ({
          kind: 'transaction',
          key: item.id,
          transactionId: item.id,
          date: item.date,
          amount: item.amount,
          account: item.account,
          transferTo: item.transfer_acct,
          name:
            stripInstallmentMetadata(item.notes ?? '') || item.payee_name || '',
        }) satisfies DueItem,
    );

  const fixed = getPendingOccurrences(
    schedules,
    monthUtils.addDays(limit, 1),
    statuses,
  )
    .filter(({ date }) => date <= limit)
    .map(
      ({ schedule, date }) =>
        ({
          kind: 'fixed',
          key: `${schedule.id}:${date}`,
          scheduleId: schedule.id,
          date,
          amount: getScheduledAmount(schedule._amount),
          account: schedule._account,
          transferTo: payees.find(payee => payee.id === schedule._payee)
            ?.transfer_acct,
          name: getScheduleName(schedule, payees),
        }) satisfies DueItem,
    );

  const bills = invoices.flatMap(invoice => {
    const card = cards.find(item => item.id === invoice.card_id);
    if (
      !card ||
      card.tombstone ||
      invoice.remaining_amount <= 0 ||
      invoice.due_date > limit
    ) {
      return [];
    }
    return {
      kind: 'invoice',
      key: invoice.id,
      card,
      date: invoice.due_date,
      amount: -invoice.remaining_amount,
      account: card.account_id,
      name: card.name,
    } satisfies DueItem;
  });

  const all: DueItem[] = [...entries, ...fixed, ...bills].sort((left, right) =>
    left.date.localeCompare(right.date),
  );

  return {
    late: all.filter(item => item.date < today),
    upcoming: all.filter(item => item.date >= today),
  };
}
