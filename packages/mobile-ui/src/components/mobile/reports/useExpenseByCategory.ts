import { useEffect, useMemo, useState } from 'react';

import * as monthUtils from '@myfinances/core/shared/months';
import { q } from '@myfinances/core/shared/query';

import { usePlanningData } from '#components/mobile/budget/planning/usePlanningData';
import { useCreditCardInvoices, useCreditCards } from '#credit-cards';
import { useAccounts } from '#hooks/useAccounts';
import { useCategories } from '#hooks/useCategories';
import { usePayees } from '#hooks/usePayees';
import { aqlQuery } from '#queries/aqlQuery';
import { COUNTED_IN_TOTALS } from '#util/countedTransactions';
import { getFixedCategoryEntries } from '#util/monthProjections';

import {
  buildCardEntriesByDueDate,
  groupExpenseByCategory,
} from './expenseByCategory';
import type { CardPurchase } from './expenseByCategory';
import { getExpenseSlices } from './expenseSlices';

// The expenses and the income of a month by category, cleared or not, as in the
// home totals. Card purchases are counted when their invoice falls due.
export function useCategorySlices(month: string) {
  const [data, setData] = useState<{
    month: string;
    expenses: CardPurchase[];
    payments: number;
    purchases: CardPurchase[];
  } | null>(null);
  const { data: categoriesData, isPending: categoriesPending } =
    useCategories();
  const categories = useMemo(
    () => categoriesData?.list ?? [],
    [categoriesData?.list],
  );
  const { data: payees = [], isPending: payeesPending } = usePayees();
  const transferPayeeIds = useMemo(
    () =>
      new Set(
        payees
          .filter(payee => payee.transfer_acct != null)
          .map(payee => payee.id),
      ),
    [payees],
  );
  const { data: accounts = [], isPending: accountsPending } = useAccounts();
  const { data: cards = [], isPending: cardsPending } = useCreditCards();
  const monthStart = monthUtils.firstDayOfMonth(month);
  const monthEnd = monthUtils.lastDayOfMonth(month);
  const { data: invoices, isPending: invoicesPending } =
    useCreditCardInvoices(monthEnd);
  const { data: previousInvoices, isPending: previousPending } =
    useCreditCardInvoices(monthUtils.subDays(monthStart, 1));

  useEffect(() => {
    if (accountsPending || cardsPending) {
      return;
    }
    let cancelled = false;
    const cardAccounts = cards
      .map(card => card.card_account_id)
      .filter((id): id is string => id != null);
    const moneyAccounts = accounts
      .filter(account => !cardAccounts.includes(account.id))
      .map(account => account.id);
    const inMonth = [
      { date: { $gte: monthStart } },
      { date: { $lte: monthEnd } },
    ];
    void Promise.all([
      aqlQuery(
        q('transactions')
          .filter({
            $and: inMonth,
            account: { $oneof: moneyAccounts },
            'account.offbudget': false,
            hide_from_totals: false,
            starting_balance_flag: false,
          })
          .select('*'),
      ),
      aqlQuery(
        q('transactions')
          .filter({
            $and: inMonth,
            account: { $oneof: moneyAccounts },
            'account.offbudget': false,
            ...COUNTED_IN_TOTALS,
            'payee.transfer_acct': { $oneof: cardAccounts },
            amount: { $lt: 0 },
          })
          .options({ splits: 'none' })
          .select('*'),
      ),
      // Reaches back far enough for any invoice still open or paid now.
      aqlQuery(
        q('transactions')
          .filter({
            account: { $oneof: cardAccounts },
            date: { $lte: monthEnd },
            amount: { $lt: 0 },
            ...COUNTED_IN_TOTALS,
          })
          .select('*'),
      ),
    ]).then(([expenses, payments, purchases]) => {
      if (!cancelled) {
        setData({
          month,
          expenses: expenses.data,
          payments: -(payments.data as CardPurchase[]).reduce(
            (sum, payment) => sum + payment.amount,
            0,
          ),
          purchases: purchases.data,
        });
      }
    });
    return () => {
      cancelled = true;
    };
  }, [
    month,
    monthStart,
    monthEnd,
    accounts,
    accountsPending,
    cards,
    cardsPending,
  ]);

  const planning = usePlanningData(month);
  // Without the payees, transfers would pass for income and expenses.
  const isLoading =
    data?.month !== month ||
    payeesPending ||
    categoriesPending ||
    invoicesPending ||
    previousPending ||
    planning.isLoading;
  if (isLoading) {
    return { isLoading, expense: [], income: [] };
  }

  // Fixed entries still to be posted, as in the home totals.
  const getFixedEntries = (type: 'income' | 'expense') =>
    getFixedCategoryEntries({
      ...planning,
      type,
      month,
      today: monthUtils.currentDay(),
    });
  // As on the home screen, a card counts when its payment account does.
  const countedCards = new Map(
    cards.flatMap(card => {
      const paying = accounts.find(item => item.id === card.account_id);
      return card.card_account_id && paying && !paying.offbudget
        ? [[card.id, card.card_account_id] as const]
        : [];
    }),
  );
  const cardEntries = buildCardEntriesByDueDate({
    cardAccountIds: countedCards,
    invoices: invoices ?? [],
    previousInvoices: previousInvoices ?? [],
    purchases: data.purchases,
    payments: data.payments,
    monthEnd,
  });
  const expense = [
    ...data.expenses,
    ...cardEntries,
    ...getFixedEntries('expense'),
  ];
  // The grouping adds up what leaves, so income is turned around for it.
  const income = [...data.expenses, ...getFixedEntries('income')].map(
    entry => ({ ...entry, amount: -entry.amount }),
  );

  return {
    isLoading,
    expense: getExpenseSlices(
      groupExpenseByCategory(expense, categories, transferPayeeIds),
      categoriesData?.grouped ?? [],
    ),
    // Income sits in a single group, so each of its categories is a slice.
    income: getExpenseSlices(
      groupExpenseByCategory(income, categories, transferPayeeIds),
      categories.map(category => ({ ...category, categories: [category] })),
    ),
  };
}

export function useExpenseByCategory(
  month: string,
  type: 'income' | 'expense' = 'expense',
) {
  const { isLoading, expense, income } = useCategorySlices(month);
  return { isLoading, slices: type === 'income' ? income : expense };
}
