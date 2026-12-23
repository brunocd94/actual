import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useTranslation } from 'react-i18next';
import { useLocation } from 'react-router';

import { send } from '@actual-app/core/platform/client/connection';
import { getNormalisedString } from '@actual-app/core/shared/normalisation';
import type { Query } from '@actual-app/core/shared/query';
import type { RuleConditionEntity } from '@actual-app/core/types/models';

import { TransactionListWithBalances } from '#components/mobile/transactions/TransactionListWithBalances';
import { useOpenMobileTransaction } from '#components/mobile/transactions/useOpenMobileTransaction';
import { useAccounts } from '#hooks/useAccounts';
import { SchedulesProvider } from '#hooks/useCachedSchedules';
import { useCategories } from '#hooks/useCategories';
import { useDateFormat } from '#hooks/useDateFormat';
import { useFormat } from '#hooks/useFormat';
import { usePayees } from '#hooks/usePayees';
import { usePreviewTransactions } from '#hooks/usePreviewTransactions';
import { getSchedulesQuery } from '#hooks/useSchedules';
import { useSyncedPref } from '#hooks/useSyncedPref';
import { useTransactions } from '#hooks/useTransactions';
import * as queries from '#queries';
import * as bindings from '#spreadsheet/bindings';

export function AllAccountTransactions() {
  const schedulesQuery = useMemo(() => getSchedulesQuery(), []);

  return (
    <SchedulesProvider query={schedulesQuery}>
      <TransactionListWithPreviews />
    </SchedulesProvider>
  );
}

function TransactionListWithPreviews() {
  const { t } = useTranslation();
  const location = useLocation();
  // Filter conditions passed by drill-downs (e.g. report activity)
  const filterConditions = location?.state?.filterConditions || [];
  const isFiltered = filterConditions.length > 0;

  const [hideReconciled] = useSyncedPref('hide-reconciled-all');
  const dateFormat = useDateFormat() || 'MM/dd/yyyy';
  const currencySymbol = useFormat().currency.symbol;

  const makeRootTransactionsQuery = useCallback(() => {
    let query = queries.transactions().options({ splits: 'all' }).select('*');
    if (hideReconciled === 'true') {
      query = query.filter({ reconciled: { $eq: false } });
    }
    return query;
  }, [hideReconciled]);

  const [currentQuery, setCurrentQuery] = useState<Query | undefined>(() =>
    isFiltered ? undefined : makeRootTransactionsQuery(),
  );
  const [transactionsQuery, setTransactionsQuery] = useState<Query | undefined>(
    currentQuery,
  );

  const [searchText, setSearchText] = useState('');
  // The ref lets the filter effect below re-run the current search without
  // depending on (and re-running for) every keystroke.
  const searchTextRef = useRef('');
  const onSearch = useCallback(
    (text: string) => {
      searchTextRef.current = text;
      setSearchText(text);
      setTransactionsQuery(currentQuery);
    },
    [currentQuery],
  );

  const [prevHideReconciled, setPrevHideReconciled] = useState(hideReconciled);
  if (hideReconciled !== prevHideReconciled) {
    setPrevHideReconciled(hideReconciled);
    if (!isFiltered) {
      const query = makeRootTransactionsQuery();
      setCurrentQuery(query);
      setTransactionsQuery(
        searchText !== ''
          ? queries.transactionsSearch(
              query,
              searchText,
              dateFormat,
              currencySymbol,
            )
          : query,
      );
    }
  }

  // Keyed on the serialized conditions, not location.state: updating the URL
  // (e.g. the search param) gives location.state a new identity each time.
  const filterConditionsKey = JSON.stringify(filterConditions);

  useEffect(() => {
    let isStale = false;

    const applyFilters = async (conditions: RuleConditionEntity[]) => {
      const { filters: queryFilters } = await send(
        'make-filters-from-conditions',
        { conditions },
      );
      const rootQuery = makeRootTransactionsQuery();
      const query = rootQuery.filter({ $and: queryFilters });
      if (!isStale) {
        setCurrentQuery(query);
        // A search typed or restored before the filters loaded had no query
        // to apply to; apply it now so rows that only match the filters
        // never show.
        const text = searchTextRef.current;
        setTransactionsQuery(
          text !== ''
            ? queries.transactionsSearch(
                query,
                text,
                dateFormat,
                currencySymbol,
              )
            : query,
        );
        // Restart any pending debounced search so it can't fire with the
        // query from before the filters loaded.
      }
    };

    const conditions: RuleConditionEntity[] = JSON.parse(filterConditionsKey);
    if (conditions.length) {
      void applyFilters(conditions);
    }

    return () => {
      isStale = true;
    };
  }, [
    filterConditionsKey,
    makeRootTransactionsQuery,
    dateFormat,
    currencySymbol,
  ]);

  const {
    transactions,
    isPending: isTransactionsLoading,
    isFetchingNextPage: isLoadingMoreTransactions,
    fetchNextPage: fetchMoreTransactions,
  } = useTransactions({
    query: transactionsQuery,
  });
  const { previewTransactions, isLoading: isPreviewTransactionsLoading } =
    usePreviewTransactions();
  const { data: accounts = [] } = useAccounts();
  const { data: payees = [] } = usePayees();
  const { data: { list: categories } = { list: [] } } = useCategories();

  const onOpenTransaction = useOpenMobileTransaction();

  const balanceBindings = useMemo(
    () => ({
      balance: bindings.allAccountBalance(),
    }),
    [],
  );

  const normalizedSearch = getNormalisedString(searchText.trim());
  const matchesSearch = (transaction: (typeof transactions)[number]) => {
    if (!normalizedSearch) return true;
    const payee = payees.find(item => item.id === transaction.payee);
    const account = accounts.find(item => item.id === transaction.account);
    const category = categories.find(item => item.id === transaction.category);
    return [transaction.notes, payee?.name, account?.name, category?.name].some(
      value =>
        value ? getNormalisedString(value).includes(normalizedSearch) : false,
    );
  };
  const transactionsToDisplay = normalizedSearch
    ? transactions.filter(matchesSearch)
    : !isFiltered
      ? previewTransactions.concat(transactions.filter(t => !t.is_child))
      : transactions;

  return (
    <TransactionListWithBalances
      isLoading={
        isFiltered
          ? isTransactionsLoading
          : normalizedSearch
            ? isTransactionsLoading
            : isPreviewTransactionsLoading
      }
      transactions={transactionsToDisplay}
      balance={balanceBindings.balance}
      isLoadingMore={isLoadingMoreTransactions}
      onLoadMore={fetchMoreTransactions}
      searchPlaceholder={t('Search All Accounts')}
      onSearch={onSearch}
      onOpenTransaction={onOpenTransaction}
      showMakeTransfer
      filtered={isFiltered}
    />
  );
}
