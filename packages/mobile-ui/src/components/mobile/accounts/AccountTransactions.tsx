import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Trans, useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router';

import { theme } from '@myfinances/components/theme';
import * as monthUtils from '@myfinances/core/shared/months';
import type { Query } from '@myfinances/core/shared/query';
import { isPreviewId } from '@myfinances/core/shared/transactions';
import type { IntegerAmount } from '@myfinances/core/shared/util';
import type {
  AccountEntity,
  TransactionEntity,
} from '@myfinances/core/types/models';

import {
  useSyncAndDownloadMutation,
  useUpdateAccountMutation,
} from '#accounts';
import { markAccountRead } from '#accounts/accountsSlice';
import * as reconciliation from '#accounts/reconciliation';
import { FinancialText } from '#components/FinancialText';
import { ReconcilingBanner } from '#components/mobile/accounts/ReconcilingBanner';
import { TransactionListWithBalances } from '#components/mobile/transactions/TransactionListWithBalances';
import { useOpenMobileTransaction } from '#components/mobile/transactions/useOpenMobileTransaction';
import { useAccountPreviewTransactions } from '#hooks/useAccountPreviewTransactions';
import { SchedulesProvider } from '#hooks/useCachedSchedules';
import { useCategories } from '#hooks/useCategories';
import { useDateFormat } from '#hooks/useDateFormat';
import { useFormat } from '#hooks/useFormat';
import { useLocale } from '#hooks/useLocale';
import { useNavigate } from '#hooks/useNavigate';
import { usePayees } from '#hooks/usePayees';
import { getSchedulesQuery } from '#hooks/useSchedules';
import { useSheetValue } from '#hooks/useSheetValue';
import { useSyncedPref } from '#hooks/useSyncedPref';
import { useTransactionBatchActions } from '#hooks/useTransactionBatchActions';
import {
  calculateRunningBalancesTopDown,
  useTransactions,
} from '#hooks/useTransactions';
import { useTransactionsSearch } from '#hooks/useTransactionsSearch';
import { pushModal } from '#modals/modalsSlice';
import * as queries from '#queries';
import { useDispatch } from '#redux';
import * as bindings from '#spreadsheet/bindings';
import { formatAccountAmount } from '#util/formatAccountAmount';

import { getCategoryFilterValues } from './categoryFilterUtils';
import {
  getTransactionTypeFilter,
  getTransactionTypeQuery,
  matchesTransactionType,
} from './transactionTypeFilter';
import { useProjectedInvoices } from './useProjectedInvoices';

export function AccountTransactions({
  account,
  isCreditCard = false,
}: {
  readonly account: AccountEntity;
  readonly isCreditCard?: boolean;
}) {
  const schedulesQuery = useMemo(
    () => getSchedulesQuery(account.id),
    [account.id],
  );

  return (
    <SchedulesProvider query={schedulesQuery}>
      <TransactionListWithPreviews
        account={account}
        isCreditCard={isCreditCard}
      />
    </SchedulesProvider>
  );
}

function TransactionListWithPreviews({
  account,
  isCreditCard,
}: {
  readonly account: AccountEntity;
  readonly isCreditCard: boolean;
}) {
  const { t } = useTranslation();
  const dateFormat = useDateFormat() || 'MM/dd/yyyy';
  const dispatch = useDispatch();
  const onOpenTransaction = useOpenMobileTransaction();
  const locale = useLocale();
  const { data: payees = [] } = usePayees();
  const { data: categoryData } = useCategories();

  const [showRunningBalances] = useSyncedPref(`show-balances-${account.id}`);
  const [accountHideReconciled] = useSyncedPref(
    `hide-reconciled-${account.id}`,
  );
  const [allHideReconciled] = useSyncedPref('hide-reconciled-all');

  const [searchParams, setSearchParams] = useSearchParams();
  const invoiceStart = isCreditCard ? searchParams.get('invoiceStart') : null;
  const invoiceEnd = isCreditCard ? searchParams.get('invoiceEnd') : null;
  const invoiceDue = isCreditCard ? searchParams.get('invoiceDue') : null;
  // What a partial payment of the last invoice left for this one.
  const invoiceCarried = Number(searchParams.get('invoiceCarried') ?? 0);
  const format = useFormat();
  const categoryFilter = searchParams.getAll('category').join(',');
  const groupFilter = searchParams.getAll('categoryGroup').join(',');
  const typeFilter = getTransactionTypeFilter(searchParams.get('type'));
  const categoryIds = useMemo(
    () => getCategoryFilterValues(searchParams, categoryData?.list ?? []).ids,
    [categoryData?.list, searchParams],
  );
  const hideReconciled = invoiceStart
    ? allHideReconciled
    : accountHideReconciled;
  const parsedReconcileAmount = parseInt(
    searchParams.get('reconcile') ?? '',
    10,
  );
  const reconcileAmount = Number.isNaN(parsedReconcileAmount)
    ? null
    : parsedReconcileAmount;
  const isReconciling = reconcileAmount != null;

  const baseTransactionsQuery = useCallback(() => {
    let query = queries
      .transactions(account.id)
      .options({ splits: isCreditCard ? 'inline' : 'all' })
      .select('*');
    if (hideReconciled === 'true' && !isReconciling) {
      query = query.filter({ reconciled: { $eq: false } });
    }
    if (typeFilter) query = query.filter(getTransactionTypeQuery(typeFilter));
    if (categoryFilter || groupFilter) {
      query = query.filter({ category: { $oneof: categoryIds } });
    }
    if (isCreditCard) {
      if (typeFilter !== 'transfer') {
        query = query.filter({ 'payee.transfer_acct': null });
      }
      // The purchases of an invoice: by date, or because it was chosen.
      if (invoiceStart && invoiceEnd) {
        query = query.filter({
          $or: [
            {
              $and: [
                { invoice_month: null },
                { date: { $gte: invoiceStart } },
                { date: { $lte: invoiceEnd } },
              ],
            },
            { invoice_month: invoiceEnd.slice(0, 7) },
          ],
        });
      }
    }
    return query;
  }, [
    account.id,
    hideReconciled,
    isReconciling,
    isCreditCard,
    invoiceStart,
    invoiceEnd,
    categoryFilter,
    groupFilter,
    typeFilter,
    categoryIds,
  ]);
  const [transactionsQuery, setTransactionsQuery] = useState<Query>(
    baseTransactionsQuery(),
  );

  const { isSearching, search } = useTransactionsSearch({
    updateQuery: setTransactionsQuery,
    resetQuery: () => setTransactionsQuery(baseTransactionsQuery()),
    dateFormat,
  });

  const searchTextRef = useRef('');

  const onSearch = useCallback(
    (searchText: string) => {
      searchTextRef.current = searchText;
      search(searchText);
    },
    [search],
  );

  useEffect(() => {
    setTransactionsQuery(baseTransactionsQuery());
    if (searchTextRef.current !== '') {
      search(searchTextRef.current);
    }
  }, [baseTransactionsQuery, search]);

  const shouldCalculateRunningBalances =
    showRunningBalances === 'true' && !!account?.id && !isSearching;

  const accountBalanceValue = useSheetValue<
    'account',
    'balance' | 'accounts-balance'
  >(
    account?.id
      ? bindings.accountBalance(account?.id)
      : bindings.allAccountBalance(),
  );

  const {
    transactions,
    runningBalances,
    isPending: isTransactionsLoading,
    isFetchingNextPage: isLoadingMoreTransactions,
    fetchNextPage: fetchMoreTransactions,
  } = useTransactions({
    query: transactionsQuery,
    options: {
      calculateRunningBalances: shouldCalculateRunningBalances
        ? calculateRunningBalancesTopDown
        : shouldCalculateRunningBalances,
      startingBalance: accountBalanceValue || 0,
    },
  });

  const {
    previewTransactions,
    previewCategories,
    runningBalances: previewRunningBalances,
    isLoading: isPreviewTransactionsLoading,
    error: previewError,
  } = useAccountPreviewTransactions({
    accountId: account?.id,
  });

  const syncAndDownload = useSyncAndDownloadMutation();
  const projected = useProjectedInvoices(account.id);
  const navigate = useNavigate();
  const onRefresh = useCallback(() => {
    if (account.id) {
      syncAndDownload.mutate({ id: account.id });
    }
  }, [account.id, syncAndDownload]);

  const allBalances = useMemo(
    () =>
      new Map<TransactionEntity['id'], IntegerAmount>([
        ...previewRunningBalances,
        ...runningBalances,
      ]),
    [runningBalances, previewRunningBalances],
  );

  useEffect(() => {
    if (account.id) {
      dispatch(markAccountRead({ id: account.id }));
    }
  }, [account.id, dispatch]);

  const { mutate: updateAccount } = useUpdateAccountMutation();
  const { onBatchEdit } = useTransactionBatchActions();

  const onExitReconciling = useCallback(() => {
    setSearchParams(
      prev => {
        prev.delete('reconcile');
        return prev;
      },
      { replace: true },
    );
  }, [setSearchParams]);

  const onDoneReconciling = useCallback(async () => {
    const didReconcile = await reconciliation.finishReconciliation(
      account.id,
      reconcileAmount,
    );

    if (didReconcile) {
      updateAccount({
        account: {
          ...account,
          last_reconciled: new Date().getTime().toString(),
        },
      });
    }

    onExitReconciling();
  }, [account, onExitReconciling, reconcileAmount, updateAccount]);

  const onCreateReconciliationTransaction = useCallback(
    async (targetDiff: number) => {
      await reconciliation.createReconciliationTransaction(
        account.id,
        targetDiff,
      );
    },
    [account.id],
  );

  const onToggleTransactionCleared = useCallback(
    (transaction: TransactionEntity) => {
      if (isPreviewId(transaction.id)) {
        return;
      }

      if (transaction.reconciled) {
        dispatch(
          pushModal({
            modal: {
              name: 'confirm-transaction-edit',
              options: {
                confirmReason: 'unlockReconciled',
                onConfirm: () => {
                  void reconciliation.unlockTransaction(transaction.id);
                },
              },
            },
          }),
        );
      } else {
        void onBatchEdit({ name: 'cleared', ids: [transaction.id] });
      }
    },
    [dispatch, onBatchEdit],
  );

  const balanceBindings = useMemo(
    () => ({
      balance: bindings.accountBalance(account.id),
      cleared: bindings.accountBalanceCleared(account.id),
      uncleared: bindings.accountBalanceUncleared(account.id),
    }),
    [account],
  );

  const previewTransactionsToDisplay = isReconciling
    ? []
    : previewTransactions.filter(transaction => {
        const payee = payees.find(item => item.id === transaction.payee);
        if (
          !matchesTransactionType(
            transaction,
            typeFilter,
            !!transaction.transfer_id || !!payee?.transfer_acct,
          )
        ) {
          return false;
        }
        if (
          (categoryFilter || groupFilter) &&
          !categoryIds.includes(previewCategories.get(transaction.id) ?? '')
        ) {
          return false;
        }
        if (!isCreditCard) return true;
        return (
          (typeFilter === 'transfer' || !payee?.transfer_acct) &&
          (!invoiceStart || transaction.date >= invoiceStart) &&
          (!invoiceEnd || transaction.date <= invoiceEnd)
        );
      });

  const transactionsToDisplay = isSearching
    ? [...transactions]
    : isCreditCard
      ? previewTransactionsToDisplay
          .filter(transaction => !transaction.is_parent)
          .concat(transactions)
      : previewTransactionsToDisplay.concat(
          transactions.filter(t => !t.is_child),
        );
  // Invoices still to pay stand among the entries, on their due dates. They
  // have no category and are expenses, so they leave narrower lists alone.
  const showProjected =
    !isCreditCard &&
    !isSearching &&
    !isReconciling &&
    !categoryFilter &&
    !groupFilter &&
    (!typeFilter || typeFilter === 'expense') &&
    projected.rows.length > 0;
  if (showProjected) {
    transactionsToDisplay.push(...projected.rows);
  }
  if (isCreditCard || showProjected) {
    transactionsToDisplay.sort((a, b) => b.date.localeCompare(a.date));
  }

  if (isCreditCard && previewError) {
    throw previewError;
  }

  return (
    <>
      {isReconciling && (
        <ReconcilingBanner
          account={account}
          targetBalance={reconcileAmount}
          onDone={onDoneReconciling}
          onExit={onExitReconciling}
          onCreateTransaction={onCreateReconciliationTransaction}
        />
      )}
      <TransactionListWithBalances
        isLoading={
          isSearching || isReconciling
            ? isTransactionsLoading
            : isTransactionsLoading || isPreviewTransactionsLoading
        }
        transactions={transactionsToDisplay}
        balance={balanceBindings.balance}
        balanceCleared={balanceBindings.cleared}
        balanceUncleared={balanceBindings.uncleared}
        runningBalances={allBalances}
        showRunningBalances={shouldCalculateRunningBalances}
        isLoadingMore={isLoadingMoreTransactions}
        onLoadMore={fetchMoreTransactions}
        searchPlaceholder={t('Search {{accountName}}', {
          accountName: account.name,
        })}
        onSearch={onSearch}
        onOpenTransaction={onOpenTransaction}
        onRefresh={onRefresh}
        isReconciling={isReconciling}
        onToggleTransactionCleared={onToggleTransactionCleared}
        showBalance={!isCreditCard}
        invoiceNames={showProjected ? projected.names : undefined}
        onOpenInvoice={id => {
          const path = projected.getPath(id);
          if (path) {
            void navigate(path);
          }
        }}
        headerContent={
          invoiceDue ? (
            <div style={{ textAlign: 'center', padding: 8 }}>
              {t('Invoice due {{date}}', {
                date: monthUtils.format(invoiceDue, 'MMMM dd, yyyy', locale),
              })}
              {invoiceCarried > 0 && (
                <div style={{ color: theme.warningText, fontSize: 12 }}>
                  <Trans>Inclui da fatura anterior:</Trans>{' '}
                  <FinancialText>
                    {formatAccountAmount(invoiceCarried, format)}
                  </FinancialText>
                </div>
              )}
            </div>
          ) : undefined
        }
      />
    </>
  );
}
