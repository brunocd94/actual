import { useEffect, useMemo, useState } from 'react';

import * as monthUtils from '@myfinances/core/shared/months';
import { q } from '@myfinances/core/shared/query';

import { useCreditCardInvoices, useCreditCards } from '#credit-cards';
import { useAccounts } from '#hooks/useAccounts';
import { useCategories } from '#hooks/useCategories';
import { usePayees } from '#hooks/usePayees';
import { aqlQuery } from '#queries/aqlQuery';
import { COUNTED_IN_TOTALS } from '#util/countedTransactions';

import {
  buildCardEntriesByDueDate,
  groupExpenseByCategory,
} from './expenseByCategory';
import type { CardPurchase } from './expenseByCategory';
import { getExpenseSlices } from './expenseSlices';

export type ExpenseDateBasis = 'due' | 'purchase';

// The expenses of a month by category, card purchases counted when their
// invoice falls due or on the day of the purchase.
export function useExpenseByCategory(
  month: string,
  dateBasis: ExpenseDateBasis,
) {
  const [data, setData] = useState<{
    month: string;
    expenses: CardPurchase[];
    payments: number;
    purchases: CardPurchase[];
  } | null>(null);
  const { data: categoriesData } = useCategories();
  const categories = useMemo(
    () => categoriesData?.list ?? [],
    [categoriesData?.list],
  );
  const { data: payees = [] } = usePayees();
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
            ...COUNTED_IN_TOTALS,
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

  const isLoading = data?.month !== month || invoicesPending || previousPending;
  const totals = useMemo(() => {
    if (isLoading) {
      return [];
    }
    // As on the home screen, a card counts when its payment account does.
    const countedCards = new Map(
      cards.flatMap(card => {
        const paying = accounts.find(item => item.id === card.account_id);
        return card.card_account_id && paying && !paying.offbudget
          ? [[card.id, card.card_account_id] as const]
          : [];
      }),
    );
    const countedAccounts = new Set(countedCards.values());
    const cardEntries =
      dateBasis === 'due'
        ? buildCardEntriesByDueDate({
            cardAccountIds: countedCards,
            invoices: invoices ?? [],
            previousInvoices: previousInvoices ?? [],
            purchases: data.purchases,
            payments: data.payments,
            monthEnd,
          })
        : data.purchases.filter(
            purchase =>
              purchase.date >= monthStart &&
              countedAccounts.has(purchase.account),
          );
    return groupExpenseByCategory(
      [...data.expenses, ...cardEntries],
      categories,
      transferPayeeIds,
    );
  }, [
    isLoading,
    data,
    dateBasis,
    accounts,
    cards,
    invoices,
    previousInvoices,
    categories,
    transferPayeeIds,
    monthStart,
    monthEnd,
  ]);

  return {
    isLoading,
    slices: getExpenseSlices(totals, categoriesData?.grouped ?? []),
  };
}
