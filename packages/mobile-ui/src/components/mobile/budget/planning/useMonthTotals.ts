import { send } from '@myfinances/core/platform/client/connection';
import * as monthUtils from '@myfinances/core/shared/months';
import { q } from '@myfinances/core/shared/query';
import { keepPreviousData, useQuery } from '@tanstack/react-query';

import { useCreditCards } from '#credit-cards';
import { useAccounts } from '#hooks/useAccounts';
import { useSyncedPref } from '#hooks/useSyncedPref';
import { aqlQuery } from '#queries/aqlQuery';
import { COUNTED_IN_TOTALS } from '#util/countedTransactions';
import {
  getCountedCardIds,
  getDueInvoiceAmount,
  getExcludedInvoiceAmount,
} from '#util/monthExpenses';

// Money that came in or went out of the accounts, cards aside. Transfers only
// move it around, and the starting balance is not income.
async function sumMonth(
  month: string,
  cardAccountIds: string[],
  filter: Record<string, unknown>,
) {
  const { data } = await aqlQuery(
    q('transactions')
      .filter({
        $and: [
          { date: { $gte: monthUtils.firstDayOfMonth(month) } },
          { date: { $lte: monthUtils.lastDayOfMonth(month) } },
          ...cardAccountIds.map(id => ({ account: { $ne: id } })),
        ],
        'account.offbudget': false,
        ...COUNTED_IN_TOTALS,
        ...filter,
      })
      .options({ splits: 'inline' })
      .calculate({ $sum: '$amount' }),
  );
  return Math.abs(Number(data) || 0);
}

// The same figures as the home screen: card purchases are expenses when their
// invoice is paid. What is still to pay is only expected, in the month the
// invoice falls due, and refunds lower it.
async function getCashTotals(
  month: string,
  cardAccountIds: string[],
  cardIds: ReadonlySet<string>,
) {
  const [income, spent, payments, invoices] = await Promise.all([
    sumMonth(month, cardAccountIds, {
      amount: { $gt: 0 },
      'payee.transfer_acct': null,
    }),
    sumMonth(month, cardAccountIds, {
      amount: { $lt: 0 },
      'payee.transfer_acct': null,
    }),
    cardAccountIds.length > 0
      ? sumMonth(month, cardAccountIds, {
          amount: { $lt: 0 },
          'payee.transfer_acct': { $oneof: cardAccountIds },
        })
      : 0,
    send('credit-card-invoices-get', {
      asOf: monthUtils.lastDayOfMonth(month),
    }),
  ]);

  const due = getDueInvoiceAmount(invoices, cardIds, month);
  // Purchases left out of totals are taken first from what is still to pay.
  const excluded = getExcludedInvoiceAmount(invoices, cardIds, month);

  return {
    income,
    spent: spent + Math.max(0, payments - Math.max(0, excluded - due)),
    unpaid: Math.max(0, due - excluded),
  };
}

export type MonthTotals = {
  month: string;
  budgeted: number;
  spent: number;
  // Card invoices of the month still to pay.
  unpaid: number;
  income: number;
  // Spent per expense category id, as a positive number.
  categories: Record<string, number>;
};

export function useMonthTotals(months: string[]) {
  const [budgetType] = useSyncedPref('budgetType');
  const handler =
    budgetType === 'tracking'
      ? 'tracking-budget-month'
      : 'envelope-budget-month';

  const { data: accounts = [], isPending: isAccountsPending } = useAccounts();
  const { data: cards = [], isPending: isCardsPending } = useCreditCards();
  const cardAccountIds = cards.flatMap(card =>
    card.card_account_id ? [card.card_account_id] : [],
  );
  const cardIds = getCountedCardIds(cards, accounts);

  return useQuery({
    queryKey: [
      'planning',
      'totals',
      handler,
      cardAccountIds,
      [...cardIds],
      ...months,
    ],
    enabled: !isAccountsPending && !isCardsPending,
    queryFn: () =>
      Promise.all(
        months.map(async month => {
          const [cells, { income, spent, unpaid }] = await Promise.all([
            send(handler, { month }),
            getCashTotals(month, cardAccountIds, cardIds),
          ]);
          const totals: MonthTotals = {
            month,
            budgeted: 0,
            spent,
            unpaid,
            income,
            categories: {},
          };
          for (const cell of cells) {
            const name = cell.name.split('!')[1] ?? cell.name;
            const value = Number(cell.value) || 0;
            if (name === 'total-budgeted') {
              // Negative in the envelope budget.
              totals.budgeted = Math.abs(value);
            } else if (name.startsWith('sum-amount-')) {
              totals.categories[name.slice('sum-amount-'.length)] = -value;
            }
          }
          return totals;
        }),
      ),
    gcTime: 0,
    // Keeps the numbers on screen while another set of months loads.
    placeholderData: keepPreviousData,
  });
}
