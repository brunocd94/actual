import * as monthUtils from '@myfinances/core/shared/months';
import { q } from '@myfinances/core/shared/query';

import { useCreditCardInvoices, useCreditCards } from '#credit-cards';
import { useAccountBalanceSummary } from '#hooks/useAccountBalanceSummary';
import { useAccounts } from '#hooks/useAccounts';
import { useSheetValue } from '#hooks/useSheetValue';
import {
  getCountedCardIds,
  getDueInvoiceAmount,
  getExcludedInvoiceAmount,
} from '#util/monthExpenses';

import { useFixedProjection } from './useMonthProjections';

// The big numbers of the home screen for a month. Everything that shows them
// reads from here, so they cannot disagree.
export function useHomeTotals(month: string) {
  const { cleared: balance, projected } = useAccountBalanceSummary(month);
  const { data: accounts = [], isPending: accountsPending } = useAccounts();
  const { data: cards = [], isPending: cardsPending } = useCreditCards();
  const endOfMonth = monthUtils.lastDayOfMonth(month);
  const { data: invoices = [], isPending: invoicesPending } =
    useCreditCardInvoices(endOfMonth);
  const cardAccountIds = cards
    .map(card => card.card_account_id)
    .filter((id): id is string => id != null);
  const accountIds = accounts
    .filter(account => !cardAccountIds.includes(account.id))
    .map(account => account.id);
  const query = q('transactions').filter({
    $and: [
      { date: { $gte: monthUtils.firstDayOfMonth(month) } },
      { date: { $lte: endOfMonth } },
    ],
    account: { $oneof: accountIds },
    'account.offbudget': false,
    'payee.transfer_acct': null,
    starting_balance_flag: false,
    hide_from_totals: false,
  });
  const paymentQuery = q('transactions')
    .filter({
      $and: [
        { date: { $gte: monthUtils.firstDayOfMonth(month) } },
        { date: { $lte: endOfMonth } },
      ],
      account: { $oneof: accountIds },
      'account.offbudget': false,
      'payee.transfer_acct': { $oneof: cardAccountIds },
      amount: { $lt: 0 },
    })
    .options({ splits: 'none' });

  const incomeCleared = useSheetValue<
    'balance',
    'selected-balance-home-income-cleared'
  >({
    name: 'selected-balance-home-income-cleared',
    query: query
      .filter({ cleared: true, amount: { $gt: 0 } })
      .calculate({ $sum: '$amount' }),
  });
  const incomeUncleared = useSheetValue<
    'balance',
    'selected-balance-home-income-uncleared'
  >({
    name: 'selected-balance-home-income-uncleared',
    query: query
      .filter({ cleared: false, amount: { $gt: 0 } })
      .calculate({ $sum: '$amount' }),
  });
  const expenseCleared = useSheetValue<
    'balance',
    'selected-balance-home-expense-cleared'
  >({
    name: 'selected-balance-home-expense-cleared',
    query: query
      .filter({ cleared: true, amount: { $lt: 0 } })
      .calculate({ $sum: '$amount' }),
  });
  const expenseUncleared = useSheetValue<
    'balance',
    'selected-balance-home-expense-uncleared'
  >({
    name: 'selected-balance-home-expense-uncleared',
    query: query
      .filter({ cleared: false, amount: { $lt: 0 } })
      .calculate({ $sum: '$amount' }),
  });
  const paymentsCleared = useSheetValue<
    'balance',
    'selected-balance-home-card-payments-cleared'
  >({
    name: 'selected-balance-home-card-payments-cleared',
    query: paymentQuery
      .filter({ cleared: true })
      .calculate({ $sum: '$amount' }),
  });
  const paymentsUncleared = useSheetValue<
    'balance',
    'selected-balance-home-card-payments-uncleared'
  >({
    name: 'selected-balance-home-card-payments-uncleared',
    query: paymentQuery
      .filter({ cleared: false })
      .calculate({ $sum: '$amount' }),
  });
  const fixed = useFixedProjection(month);
  const countedCardIds = getCountedCardIds(cards, accounts);
  const pendingInvoices =
    getDueInvoiceAmount(invoices, countedCardIds, month) +
    getDueInvoiceAmount(
      invoices,
      countedCardIds,
      month,
      undefined,
      'projected_amount',
    ) -
    // Already among the payments still to confirm.
    getDueInvoiceAmount(
      invoices,
      countedCardIds,
      month,
      undefined,
      'scheduled_amount',
    );
  // Card purchases left out of totals, taken first from what is still to pay.
  const excluded = getExcludedInvoiceAmount(invoices, countedCardIds, month);
  const excludedPending = Math.min(
    excluded,
    getDueInvoiceAmount(invoices, countedCardIds, month),
  );
  const isLoading =
    [
      balance,
      projected,
      incomeCleared,
      incomeUncleared,
      expenseCleared,
      expenseUncleared,
      paymentsCleared,
      paymentsUncleared,
    ].some(value => value == null) ||
    fixed == null ||
    accountsPending ||
    cardsPending ||
    invoicesPending;

  return {
    isLoading,
    balance,
    // The same figure as the accounts screen: it carries what is still open
    // from earlier months.
    projected,
    income: {
      cleared: incomeCleared ?? 0,
      uncleared: (incomeUncleared ?? 0) + (fixed?.income ?? 0),
    },
    expenses: {
      cleared:
        Math.abs(expenseCleared ?? 0) +
        Math.max(
          0,
          Math.abs(paymentsCleared ?? 0) - (excluded - excludedPending),
        ),
      uncleared:
        Math.abs((expenseUncleared ?? 0) + (paymentsUncleared ?? 0)) +
        pendingInvoices -
        excludedPending +
        (fixed?.expenses ?? 0),
    },
  };
}
