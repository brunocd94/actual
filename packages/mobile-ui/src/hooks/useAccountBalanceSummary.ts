import * as monthUtils from '@myfinances/core/shared/months';

import { usePlanningData } from '#components/mobile/budget/planning/usePlanningData';
import { useCreditCardInvoices, useCreditCards } from '#credit-cards';
import { allAccountBalance } from '#spreadsheet/bindings';
import { getFixedBalanceByAccount } from '#util/monthProjections';

import { useAccounts } from './useAccounts';
import { useSheetValue } from './useSheetValue';

export function useAccountBalanceSummary(month: string) {
  const { data: accounts = [], isPending: accountsPending } = useAccounts();
  const { data: cards = [], isPending: cardsPending } = useCreditCards();
  const endOfMonth = monthUtils.lastDayOfMonth(month);
  const { data: invoices = [], isPending: invoicesPending } =
    useCreditCardInvoices(endOfMonth);
  const accountIds = accounts
    .filter(account => !cards.some(card => card.card_account_id === account.id))
    .map(account => account.id);
  const query = allAccountBalance()
    .query.filter({
      account: { $oneof: accountIds },
      date: { $lte: endOfMonth },
    })
    .options({ splits: 'none' });

  const cleared = useSheetValue<'balance', 'selected-balance-accounts-cleared'>(
    {
      name: 'selected-balance-accounts-cleared',
      query: query.filter({ cleared: true }),
    },
  );
  const projected = useSheetValue<
    'balance',
    'selected-balance-accounts-projected'
  >({
    name: 'selected-balance-accounts-projected',
    query,
  });

  const planning = usePlanningData(month);
  // What each account is still expected to pay by the end of the month, net of
  // what it is expected to receive from fixed entries.
  const pendingByAccount = new Map<string, number>();
  for (const invoice of invoices) {
    const card = cards.find(item => item.id === invoice.card_id);
    // An invoice weighs on the month it falls due, not before.
    if (card?.account_id && invoice.due_date <= endOfMonth) {
      pendingByAccount.set(
        card.account_id,
        (pendingByAccount.get(card.account_id) ?? 0) +
          invoice.remaining_amount +
          (invoice.projected_amount ?? 0) -
          (invoice.scheduled_amount ?? 0),
      );
    }
  }
  const fixed = getFixedBalanceByAccount({
    ...planning,
    month,
    today: monthUtils.currentDay(),
  });
  for (const [account, change] of fixed) {
    pendingByAccount.set(
      account,
      (pendingByAccount.get(account) ?? 0) - change,
    );
  }
  const overdueInvoices = accounts.reduce(
    (sum, account) =>
      !account.closed && account.include_in_total
        ? sum + (pendingByAccount.get(account.id) ?? 0)
        : sum,
    0,
  );

  return {
    cleared: accountsPending || cardsPending ? null : cleared,
    projected:
      accountsPending ||
      cardsPending ||
      invoicesPending ||
      planning.isLoading ||
      projected == null
        ? null
        : projected - overdueInvoices,
    pendingByAccount:
      accountsPending || cardsPending || invoicesPending || planning.isLoading
        ? null
        : pendingByAccount,
  };
}
