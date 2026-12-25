import { useMemo, useState } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router';

import { Button } from '@myfinances/components/button';
import { Text } from '@myfinances/components/text';
import { theme } from '@myfinances/components/theme';
import { View } from '@myfinances/components/view';
import * as monthUtils from '@myfinances/core/shared/months';
import { getNormalisedString } from '@myfinances/core/shared/normalisation';
import { q } from '@myfinances/core/shared/query';
import { isPreviewId } from '@myfinances/core/shared/transactions';
import type { TransactionEntity } from '@myfinances/core/types/models';
import { useQuery } from '@tanstack/react-query';

import { FinancialText } from '#components/FinancialText';
import { MobileMonthPicker } from '#components/mobile/MobileMonthPicker';
import { CardMarker } from '#components/mobile/transactions/CardMarker';
import { stripInstallmentMetadata } from '#components/mobile/transactions/installments';
import { buildMonthlyInvoiceGroups } from '#components/mobile/transactions/monthlyInvoiceGroups';
import { TransactionListWithBalances } from '#components/mobile/transactions/TransactionListWithBalances';
import { useOpenMobileTransaction } from '#components/mobile/transactions/useOpenMobileTransaction';
import { PrivacyFilter } from '#components/PrivacyFilter';
import {
  creditCardInvoiceQueries,
  useCreditCardInvoices,
  useCreditCards,
} from '#credit-cards';
import { useAccounts } from '#hooks/useAccounts';
import {
  SchedulesProvider,
  useCachedSchedules,
} from '#hooks/useCachedSchedules';
import { useCategories } from '#hooks/useCategories';
import { useDateFormat } from '#hooks/useDateFormat';
import { useFormat } from '#hooks/useFormat';
import { useLocalPref } from '#hooks/useLocalPref';
import { useNavigate } from '#hooks/useNavigate';
import { usePayees } from '#hooks/usePayees';
import { usePreviewTransactions } from '#hooks/usePreviewTransactions';
import { getSchedulesQuery } from '#hooks/useSchedules';
import { useSyncedPref } from '#hooks/useSyncedPref';
import { useTransactions } from '#hooks/useTransactions';
import * as queries from '#queries';
import { aqlQuery } from '#queries/aqlQuery';
import * as bindings from '#spreadsheet/bindings';
import { formatAccountAmount } from '#util/formatAccountAmount';

import { getCategoryFilterValues } from './categoryFilterUtils';
import {
  getTransactionTypeFilter,
  getTransactionTypeQuery,
  matchesTransactionType,
} from './transactionTypeFilter';

export function MonthlyTransactions() {
  const schedulesQuery = useMemo(() => getSchedulesQuery(), []);
  return (
    <SchedulesProvider query={schedulesQuery}>
      <MonthlyTransactionsContent />
    </SchedulesProvider>
  );
}

function MonthlyTransactionsContent() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const onOpenTransaction = useOpenMobileTransaction();
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useState(params.get('search') ?? '');
  const accountFilter = params.get('account') ?? '';
  const categoryFilter = params.getAll('category').join(',');
  const groupFilter = params.getAll('categoryGroup').join(',');
  const typeFilter = getTransactionTypeFilter(params.get('type'));
  const [balanceMonth, setBalanceMonth] = useLocalPref('ui.balanceMonth');
  const [allMonths, setAllMonths] = useState(false);
  const historyKey = JSON.stringify([
    allMonths,
    accountFilter,
    groupFilter,
    categoryFilter,
    typeFilter,
    search,
  ]);
  const [pagination, setPagination] = useState({ key: historyKey, limit: 50 });
  const historyLimit = pagination.key === historyKey ? pagination.limit : 50;
  const month = balanceMonth ?? monthUtils.currentMonth();
  const format = useFormat();
  const firstDay = monthUtils.firstDayOfMonth(month);
  const lastDay = monthUtils.lastDayOfMonth(month);
  const dateFormat = useDateFormat() || 'MM/dd/yyyy';
  const { schedules } = useCachedSchedules();
  const currencySymbol = useFormat().currency.symbol;
  const [hideReconciled] = useSyncedPref('hide-reconciled-all');
  const { data: accounts = [], isPending: accountsPending } = useAccounts();
  const { data: cards = [], isPending: cardsPending } = useCreditCards();
  const {
    data: { list: categories } = { list: [] },
    isPending: categoriesPending,
  } = useCategories();
  const categoryIds = getCategoryFilterValues(params, categories).ids;
  const { data: payees = [], isPending: payeesPending } = usePayees();
  const ledgerIds = cards.flatMap(card =>
    card.card_account_id ? [card.card_account_id] : [],
  );
  const latestCardQuery = q('transactions')
    .filter({ account: { $oneof: ledgerIds } })
    .orderBy({ date: 'desc' })
    .limit(1)
    .select(['date']);
  const latestCard = useQuery({
    queryKey: ['latest-card-transaction', latestCardQuery.serialize()],
    queryFn: async () => {
      const { data }: { data: Pick<TransactionEntity, 'date'>[] } =
        await aqlQuery(latestCardQuery);
      return data[0]?.date ?? null;
    },
    enabled: allMonths && !cardsPending && ledgerIds.length > 0,
    throwOnError: true,
  });
  const latestDate = latestCard.data ?? monthUtils.currentDay();
  const invoiceAsOf = allMonths
    ? [latestDate, monthUtils.currentDay()].sort().at(-1)
    : lastDay;
  const { data: invoices = [], isPending: invoicesPending } =
    useCreditCardInvoices(invoiceAsOf, true);
  const {
    previewTransactions,
    previewCategories,
    isLoading: previewsPending,
    error: previewError,
  } = usePreviewTransactions();

  const normalAccounts = accounts.filter(
    account => !ledgerIds.includes(account.id),
  );
  const accountIds = normalAccounts
    .filter(account => !accountFilter || account.id === accountFilter)
    .map(account => account.id);
  const selectedCards = cards.filter(
    card =>
      !card.tombstone && (!accountFilter || card.account_id === accountFilter),
  );
  const monthInvoices = invoices.filter(
    invoice =>
      (allMonths || invoice.due_date.startsWith(month)) &&
      selectedCards.some(card => card.id === invoice.card_id),
  );
  const cardIds = selectedCards.flatMap(card =>
    card.card_account_id ? [card.card_account_id] : [],
  );
  const periods = monthInvoices.map(invoice => invoice.period_start).sort();
  const closingDates = monthInvoices
    .map(invoice => invoice.closing_date)
    .sort();
  const cardStart = periods[0] ?? firstDay;
  const cardEnd = closingDates[closingDates.length - 1] ?? lastDay;

  const bankQuery = q('transactions')
    .filter({
      $and: [
        ...(!allMonths
          ? [{ date: { $gte: firstDay } }, { date: { $lte: lastDay } }]
          : []),
        ...(typeFilter === 'transfer'
          ? []
          : ledgerIds.map(id => ({ 'payee.transfer_acct': { $ne: id } }))),
      ],
      ...getTransactionTypeQuery(typeFilter),
      account: { $oneof: accountIds },
      ...((categoryFilter || groupFilter) && {
        category: { $oneof: categoryIds },
      }),
      ...(hideReconciled === 'true' && { reconciled: false }),
    })
    .options({ splits: 'inline' })
    .select('*');
  const cardQuery = q('transactions')
    .filter({
      ...(!allMonths && {
        $or: [
          {
            $and: [{ date: { $gte: cardStart } }, { date: { $lte: cardEnd } }],
          },
          {
            invoice_month: {
              $oneof: closingDates.map(date => date.slice(0, 7)),
            },
          },
        ],
      }),
      account: { $oneof: cardIds },
      'payee.transfer_acct': null,
      ...getTransactionTypeQuery(typeFilter),
      ...((categoryFilter || groupFilter) && {
        category: { $oneof: categoryIds },
      }),
      ...(hideReconciled === 'true' && { reconciled: false }),
    })
    .options({ splits: 'inline' })
    .select('*');

  const bankResult = useQuery({
    queryKey: [
      ...creditCardInvoiceQueries.all(),
      'monthly-bank',
      bankQuery.serialize(),
    ],
    queryFn: async () => {
      const { data }: { data: TransactionEntity[] } = await aqlQuery(bankQuery);
      return data;
    },
    enabled:
      !allMonths && !accountsPending && !cardsPending && !categoriesPending,
    throwOnError: true,
  });
  const cardResult = useQuery({
    queryKey: [
      ...creditCardInvoiceQueries.all(),
      'monthly-card',
      cardQuery.serialize(),
    ],
    queryFn: async () => {
      const { data }: { data: TransactionEntity[] } = await aqlQuery(cardQuery);
      return data;
    },
    enabled: !cardsPending && !invoicesPending && !categoriesPending,
    throwOnError: true,
  });
  const historyQuery =
    allMonths && !accountsPending && !cardsPending && !categoriesPending
      ? search.trim()
        ? queries.transactionsSearch(
            bankQuery,
            search.trim(),
            dateFormat,
            currencySymbol,
          )
        : bankQuery
      : undefined;
  const history = useTransactions({ query: historyQuery });
  const historyTotals = useQuery({
    queryKey: [
      ...creditCardInvoiceQueries.all(),
      'history-totals',
      historyQuery?.serialize(),
    ],
    queryFn: async () => {
      if (!historyQuery) {
        throw new Error('Transaction history query is unavailable');
      }
      const [income, expenses] = await Promise.all([
        aqlQuery(
          historyQuery
            .filter({
              is_parent: false,
              starting_balance_flag: false,
              hide_from_totals: false,
              amount: { $gt: 0 },
            })
            .calculate({ $sum: '$amount' }),
        ),
        aqlQuery(
          historyQuery
            .filter({
              is_parent: false,
              starting_balance_flag: false,
              hide_from_totals: false,
              amount: { $lt: 0 },
            })
            .calculate({ $sum: '$amount' }),
        ),
      ]);
      return {
        income: Number(income.data ?? 0),
        expenses: -Number(expenses.data ?? 0),
      };
    },
    enabled: !!historyQuery,
    throwOnError: true,
  });

  const preview = search
    ? []
    : previewTransactions.filter(transaction => {
        const payee = payees.find(item => item.id === transaction.payee);
        return (
          matchesTransactionType(
            transaction,
            typeFilter,
            !!transaction.transfer_id || !!payee?.transfer_acct,
          ) &&
          (!(categoryFilter || groupFilter) ||
            categoryIds.includes(
              previewCategories.get(transaction.id) ?? '',
            )) &&
          !transaction.is_parent &&
          (!hideReconciled ||
            hideReconciled !== 'true' ||
            !transaction.reconciled) &&
          (typeFilter === 'transfer' ||
            !ledgerIds.includes(payee?.transfer_acct ?? ''))
        );
      });
  const bankPreviews = preview.filter(
    transaction =>
      accountIds.includes(transaction.account) &&
      (allMonths ||
        (transaction.date >= firstDay && transaction.date <= lastDay)),
  );
  const cardPreviews = preview.filter(transaction => {
    const payee = payees.find(item => item.id === transaction.payee);
    return cardIds.includes(transaction.account) && !payee?.transfer_acct;
  });
  const filteredPreviews = [
    ...bankPreviews,
    ...cardPreviews.filter(
      transaction =>
        allMonths ||
        (transaction.date >= cardStart && transaction.date <= cardEnd),
    ),
  ];
  const normalizedSearch = getNormalisedString(search.trim());
  function matchesSearch(transaction: TransactionEntity) {
    const payee = payees.find(item => item.id === transaction.payee);
    const account = accounts.find(item => item.id === transaction.account);
    const category = categories.find(item => item.id === transaction.category);
    // Tags are written in the notes.
    return [transaction.notes, payee?.name, account?.name, category?.name].some(
      value =>
        value ? getNormalisedString(value).includes(normalizedSearch) : false,
    );
  }
  // Invoices add up only what is confirmed; the rest is listed on its own.
  const cardRows = cardResult.data ?? [];
  const expectedCharges =
    typeFilter === 'transfer'
      ? []
      : cardRows.filter(transaction => !transaction.cleared);
  const invoiceGroups = buildMonthlyInvoiceGroups(
    selectedCards,
    typeFilter === 'transfer' ? [] : monthInvoices,
    cardRows.filter(transaction => transaction.cleared),
    {
      includePaid: allMonths,
      onlyListedPurchases: !!(categoryFilter || groupFilter),
      matchesSearch: normalizedSearch ? matchesSearch : undefined,
    },
  );
  const invoiceNames = new Map(
    invoiceGroups.map(group => [group.transaction.id, group.card.name]),
  );
  const transactions = [
    ...(allMonths
      ? history.isPlaceholderData
        ? []
        : history.transactions
      : (bankResult.data ?? [])),
    ...bankPreviews,
    ...expectedCharges,
    ...invoiceGroups.map(group => group.transaction),
  ]
    .filter(transaction => {
      if (invoiceNames.has(transaction.id)) {
        if (typeFilter === 'income' || typeFilter === 'transfer') return false;
      } else if (
        !matchesTransactionType(
          transaction,
          typeFilter,
          !!transaction.transfer_id ||
            !!payees.find(item => item.id === transaction.payee)?.transfer_acct,
        )
      ) {
        return false;
      }
      // Invoice groups were already searched, purchase by purchase.
      if (!normalizedSearch || invoiceNames.has(transaction.id)) return true;
      return allMonths || matchesSearch(transaction);
    })
    .sort((a, b) => b.date.localeCompare(a.date));
  // What is not cleared yet stays in its own block above the list, the oldest
  // first. A search shows everything in the list instead.
  const today = monthUtils.currentDay();
  const pending =
    allMonths || search
      ? filteredPreviews
      : [
          ...new Map(
            [
              ...transactions.filter(
                transaction =>
                  !invoiceNames.has(transaction.id) && !transaction.cleared,
              ),
              ...filteredPreviews,
            ].map(transaction => [transaction.id, transaction]),
          ).values(),
        ].sort((a, b) => a.date.localeCompare(b.date));
  const pendingIds = new Set(
    allMonths || search ? [] : pending.map(transaction => transaction.id),
  );
  const displayedTransactions = allMonths
    ? transactions.slice(0, historyLimit)
    : transactions.filter(transaction => !pendingIds.has(transaction.id));
  const visibleTransactions = transactions.filter(
    transaction => !transaction.is_parent,
  );
  // An initial balance is where the account starts, not income or expense. A
  // fixed entry only counts once it is confirmed.
  const movements = visibleTransactions.filter(
    transaction =>
      !transaction.starting_balance_flag &&
      !transaction.hide_from_totals &&
      !isPreviewId(transaction.id),
  );
  const incomeCleared = movements
    .filter(transaction => transaction.amount > 0 && transaction.cleared)
    .reduce((sum, transaction) => sum + transaction.amount, 0);
  const incomeUncleared = movements
    .filter(transaction => transaction.amount > 0 && !transaction.cleared)
    .reduce((sum, transaction) => sum + transaction.amount, 0);
  const expenseCleared = movements
    .filter(transaction => transaction.amount < 0 && transaction.cleared)
    .reduce((sum, transaction) => sum + Math.abs(transaction.amount), 0);
  const expenseUncleared = movements
    .filter(transaction => transaction.amount < 0 && !transaction.cleared)
    .reduce((sum, transaction) => sum + Math.abs(transaction.amount), 0);
  const historyInvoicesAndPreviews = visibleTransactions.filter(
    transaction =>
      invoiceNames.has(transaction.id) ||
      expectedCharges.some(charge => charge.id === transaction.id),
  );
  const totalIncome = allMonths
    ? (historyTotals.data?.income ?? 0) +
      historyInvoicesAndPreviews
        .filter(item => item.amount > 0)
        .reduce((sum, item) => sum + item.amount, 0)
    : incomeCleared + incomeUncleared;
  const totalExpenses = allMonths
    ? (historyTotals.data?.expenses ?? 0) +
      historyInvoicesAndPreviews
        .filter(item => item.amount < 0)
        .reduce((sum, item) => sum - item.amount, 0)
    : expenseCleared + expenseUncleared;
  // Purchases left out of totals are still part of the invoices listed.
  const excludedFromInvoices = invoiceGroups.reduce(
    (sum, group) =>
      sum +
      Math.min(-group.transaction.amount, group.invoice.excluded_amount ?? 0),
    0,
  );

  const countedExpenses = Math.max(0, totalExpenses - excludedFromInvoices);

  function clearFilters() {
    setSearch('');
    setParams(
      previous => {
        previous.delete('account');
        previous.delete('category');
        previous.delete('categoryGroup');
        previous.delete('type');
        previous.delete('search');
        return previous;
      },
      { replace: true },
    );
  }

  function openInvoice(id: string) {
    const group = invoiceGroups.find(item => item.transaction.id === id);
    if (!group?.card.card_account_id) {
      throw new Error('The selected credit card invoice is unavailable');
    }
    const query = new URLSearchParams({
      invoiceStart: group.invoice.period_start,
      invoiceEnd: group.invoice.closing_date,
      invoiceDue: group.invoice.due_date,
    });
    if (group.invoice.carried_in) {
      query.set('invoiceCarried', String(group.invoice.carried_in));
    }
    params.getAll('category').forEach(id => query.append('category', id));
    params
      .getAll('categoryGroup')
      .forEach(id => query.append('categoryGroup', id));
    if (search) query.set('search', search);
    void navigate(
      `/accounts/${group.card.card_account_id}?${query.toString()}`,
    );
  }

  if (previewError) {
    throw previewError;
  }
  if (allMonths && history.error) throw history.error;

  return (
    <TransactionListWithBalances
      isLoading={
        accountsPending ||
        cardsPending ||
        categoriesPending ||
        invoicesPending ||
        payeesPending ||
        previewsPending ||
        (allMonths
          ? history.isPending ||
            history.isPlaceholderData ||
            historyTotals.isPending ||
            (ledgerIds.length > 0 && latestCard.isPending)
          : bankResult.isPending) ||
        cardResult.isPending
      }
      transactions={displayedTransactions}
      balance={bindings.allAccountBalance()}
      showBalance={false}
      headerContent={
        <View
          data-testid="monthly-transaction-filters"
          style={{ alignItems: 'center', gap: 8, padding: '0 10px' }}
        >
          <View data-vrt-mask="true">
            <MobileMonthPicker
              month={month}
              isUnfiltered={allMonths}
              onClear={() => setAllMonths(true)}
              onChange={value => {
                setBalanceMonth(value);
                setAllMonths(false);
              }}
            />
          </View>
          <View
            data-testid="monthly-transaction-summary"
            style={{
              width: '100%',
              flexDirection: 'row',
              gap: 6,
              paddingBottom: 4,
            }}
          >
            <View
              style={{
                flex: 1,
                alignItems: 'center',
                gap: 2,
                padding: '6px 8px',
                borderWidth: 1,
                borderColor: theme.tableBorder,
                borderRadius: 10,
                backgroundColor: theme.tableRowHeaderBackground,
              }}
            >
              <Text
                style={{
                  color: theme.numberPositive,
                  fontSize: 12,
                  fontWeight: 700,
                }}
              >
                <Trans>Receitas</Trans>
              </Text>
              <PrivacyFilter>
                <FinancialText
                  style={{
                    color: theme.numberPositive,
                    fontSize: 18,
                    fontWeight: 700,
                  }}
                >
                  {formatAccountAmount(totalIncome, format)}
                </FinancialText>
              </PrivacyFilter>
            </View>
            <View
              style={{
                flex: 1,
                alignItems: 'center',
                gap: 2,
                padding: '6px 8px',
                borderWidth: 1,
                borderColor: theme.tableBorder,
                borderRadius: 10,
                backgroundColor: theme.tableRowHeaderBackground,
              }}
            >
              <Text
                style={{
                  color: theme.numberNegative,
                  fontSize: 12,
                  fontWeight: 700,
                }}
              >
                <Trans>Despesas</Trans>
              </Text>
              <PrivacyFilter>
                <FinancialText
                  style={{
                    color: theme.numberNegative,
                    fontSize: 18,
                    fontWeight: 700,
                  }}
                >
                  {formatAccountAmount(countedExpenses, format)}
                </FinancialText>
              </PrivacyFilter>
            </View>
          </View>
          {pending.length > 0 && (
            <View
              data-testid="monthly-pending"
              style={{
                width: '100%',
                gap: 3,
                marginBottom: 8,
              }}
            >
              <Text style={{ fontSize: 17, fontWeight: 700 }}>
                <Trans>Pendentes</Trans>
              </Text>
              {pending.map(transaction => {
                const isLate = transaction.date < today;
                const isDueToday = transaction.date === today;
                const tone = isLate
                  ? theme.errorText
                  : isDueToday
                    ? theme.warningText
                    : theme.pageTextSubdued;
                return (
                  <Button
                    key={transaction.id}
                    variant="bare"
                    onPress={() => onOpenTransaction(transaction)}
                    style={{
                      minHeight: 40,
                      flexShrink: 0,
                      flexDirection: 'row',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 8,
                      padding: '3px 10px',
                      textAlign: 'left',
                      border: `1px solid ${isLate || isDueToday ? tone : theme.tableBorder}`,
                      borderLeftWidth: 4,
                      borderRadius: 8,
                      backgroundColor: isLate
                        ? theme.errorBackground
                        : theme.tableRowHeaderBackground,
                    }}
                  >
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <View
                        style={{ flexDirection: 'row', alignItems: 'center' }}
                      >
                        <CardMarker accountIds={[transaction.account]} />
                        <Text
                          style={{
                            fontSize: 13,
                            fontWeight: 700,
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                          }}
                        >
                          {schedules.find(
                            item => item.id === transaction.schedule,
                          )?.name ||
                            stripInstallmentMetadata(transaction.notes ?? '') ||
                            payees.find(item => item.id === transaction.payee)
                              ?.name ||
                            t('Scheduled transaction')}
                        </Text>
                      </View>
                      <Text
                        style={{ color: tone, fontSize: 10, fontWeight: 700 }}
                      >
                        {monthUtils.format(transaction.date, dateFormat)} ·{' '}
                        {isLate ? (
                          <Trans>Vencido</Trans>
                        ) : isDueToday ? (
                          <Trans>Vence hoje</Trans>
                        ) : isPreviewId(transaction.id) ? (
                          <Trans>Projetado</Trans>
                        ) : (
                          <Trans>Não efetivado</Trans>
                        )}
                      </Text>
                    </View>
                    <Text
                      style={{
                        color:
                          transaction.amount >= 0
                            ? theme.numberPositive
                            : theme.numberNegative,
                        fontWeight: 700,
                      }}
                    >
                      {formatAccountAmount(transaction.amount, format)}
                    </Text>
                  </Button>
                );
              })}
            </View>
          )}
        </View>
      }
      searchPlaceholder={t('Search All Accounts')}
      searchAtTop
      belowSearch={
        <View
          data-testid="transaction-type-filter"
          style={{ flexDirection: 'row', gap: 4, padding: '0 10px 4px' }}
        >
          {(
            [
              { value: null, label: t('All') },
              { value: 'income', label: t('Income') },
              { value: 'expense', label: t('Expenses') },
              { value: 'transfer', label: t('Transferências') },
            ] as const
          ).map(option => (
            <Button
              key={option.value ?? 'all'}
              variant={option.value === typeFilter ? 'primary' : 'normal'}
              aria-pressed={option.value === typeFilter}
              onPress={() =>
                setParams(
                  previous => {
                    if (option.value) previous.set('type', option.value);
                    else previous.delete('type');
                    return previous;
                  },
                  { replace: true },
                )
              }
              style={{
                flex: 1,
                minWidth: 0,
                height: 32,
                padding: '0 2px',
                borderRadius: 16,
                fontSize: 12,
              }}
            >
              {option.label}
            </Button>
          ))}
        </View>
      }
      onSearch={setSearch}
      isLoadingMore={allMonths && history.isFetchingNextPage}
      onLoadMore={() => {
        if (allMonths && !history.isFetchingNextPage) {
          if (history.hasNextPage) {
            void history.fetchNextPage().then(result => {
              if (!result.isFetchNextPageError) {
                setPagination({ key: historyKey, limit: historyLimit + 50 });
              }
            });
          } else if (historyLimit < transactions.length) {
            setPagination({ key: historyKey, limit: historyLimit + 50 });
          }
        }
      }}
      onOpenTransaction={onOpenTransaction}
      invoiceNames={invoiceNames}
      onOpenInvoice={openInvoice}
      showAccountName
      showMakeTransfer
      emptyTitle={
        accountFilter || categoryFilter || groupFilter || typeFilter || search
          ? t('No transactions match')
          : t('No transactions')
      }
      emptyDescription={
        accountFilter || categoryFilter || groupFilter || typeFilter || search
          ? t(
              'There are no transactions for the selected account, category, month or search.',
            )
          : allMonths
            ? t('There are no transactions.')
            : t('There are no transactions for this month.')
      }
      onClearEmptyFilters={
        accountFilter || categoryFilter || groupFilter || typeFilter || search
          ? clearFilters
          : undefined
      }
    />
  );
}
