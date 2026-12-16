import { useMemo, useState } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router';

import { styles } from '@actual-app/components/styles';
import { Text } from '@actual-app/components/text';
import { theme } from '@actual-app/components/theme';
import { View } from '@actual-app/components/view';
import * as monthUtils from '@actual-app/core/shared/months';
import { q } from '@actual-app/core/shared/query';
import type { TransactionEntity } from '@actual-app/core/types/models';
import { useQuery } from '@tanstack/react-query';

import { FinancialText } from '#components/FinancialText';
import { TransactionListWithBalances } from '#components/mobile/transactions/TransactionListWithBalances';
import { PrivacyFilter } from '#components/PrivacyFilter';
import { HomeMonthPicker } from '#components/reports/HomeMonthPicker';
import {
  creditCardInvoiceQueries,
  useCreditCardInvoices,
  useCreditCards,
} from '#credit-cards';
import { useAccounts } from '#hooks/useAccounts';
import { SchedulesProvider } from '#hooks/useCachedSchedules';
import { useCategories } from '#hooks/useCategories';
import { useDateFormat } from '#hooks/useDateFormat';
import { useFormat } from '#hooks/useFormat';
import { useLocalPref } from '#hooks/useLocalPref';
import { useNavigate } from '#hooks/useNavigate';
import { usePayees } from '#hooks/usePayees';
import { usePreviewTransactions } from '#hooks/usePreviewTransactions';
import { getSchedulesQuery } from '#hooks/useSchedules';
import { useSyncedPref } from '#hooks/useSyncedPref';
import * as queries from '#queries';
import { aqlQuery } from '#queries/aqlQuery';
import * as bindings from '#spreadsheet/bindings';
import { formatAccountAmount } from '#util/formatAccountAmount';
import { buildMonthlyInvoiceGroups } from '../transactions/monthlyInvoiceGroups';
import { useOpenMobileTransaction } from '../transactions/useOpenMobileTransaction';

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
  const categoryFilter = params.get('category') ?? '';
  const [balanceMonth, setBalanceMonth] = useLocalPref('ui.balanceMonth');
  const month = balanceMonth ?? monthUtils.currentMonth();
  const format = useFormat();
  const firstDay = monthUtils.firstDayOfMonth(month);
  const lastDay = monthUtils.lastDayOfMonth(month);
  const dateFormat = useDateFormat() || 'MM/dd/yyyy';
  const currencySymbol = useFormat().currency.symbol;
  const [hideReconciled] = useSyncedPref('hide-reconciled-all');
  const { data: accounts = [], isPending: accountsPending } = useAccounts();
  const { data: cards = [], isPending: cardsPending } = useCreditCards();
  const { data: { list: categories } = { list: [] } } = useCategories();
  const { data: payees = [], isPending: payeesPending } = usePayees();
  const { data: invoices = [], isPending: invoicesPending } =
    useCreditCardInvoices(lastDay, true);
  const {
    previewTransactions,
    previewCategories,
    isLoading: previewsPending,
    error: previewError,
  } = usePreviewTransactions();

  const ledgerIds = cards.flatMap(card =>
    card.card_account_id ? [card.card_account_id] : [],
  );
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
      invoice.due_date.startsWith(month) &&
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

  let bankQuery = q('transactions')
    .filter({
      $and: [
        { date: { $gte: firstDay } },
        { date: { $lte: lastDay } },
        ...ledgerIds.map(id => ({ 'payee.transfer_acct': { $ne: id } })),
      ],
      account: { $oneof: accountIds },
      ...(categoryFilter && { category: categoryFilter }),
      ...(hideReconciled === 'true' && { reconciled: false }),
    })
    .options({ splits: 'inline' })
    .select('*');
  let cardQuery = q('transactions')
    .filter({
      $and: [{ date: { $gte: cardStart } }, { date: { $lte: cardEnd } }],
      account: { $oneof: cardIds },
      'payee.transfer_acct': null,
      ...(categoryFilter && { category: categoryFilter }),
      ...(hideReconciled === 'true' && { reconciled: false }),
    })
    .options({ splits: 'inline' })
    .select('*');
  if (search) {
    bankQuery = queries.transactionsSearch(
      bankQuery,
      search,
      dateFormat,
      currencySymbol,
    );
    cardQuery = queries.transactionsSearch(
      cardQuery,
      search,
      dateFormat,
      currencySymbol,
    );
  }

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
    enabled: !accountsPending && !cardsPending,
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
    enabled: !cardsPending && !invoicesPending,
    throwOnError: true,
  });

  const preview = search
    ? []
    : previewTransactions.filter(transaction => {
        const payee = payees.find(item => item.id === transaction.payee);
        return (
          (!categoryFilter ||
            previewCategories.get(transaction.id) === categoryFilter) &&
          !transaction.is_parent &&
          (!hideReconciled ||
            hideReconciled !== 'true' ||
            !transaction.reconciled) &&
          !ledgerIds.includes(payee?.transfer_acct ?? '')
        );
      });
  const bankPreviews = preview.filter(
    transaction =>
      accountIds.includes(transaction.account) &&
      transaction.date >= firstDay &&
      transaction.date <= lastDay,
  );
  const cardPreviews = preview.filter(transaction => {
    const payee = payees.find(item => item.id === transaction.payee);
    return cardIds.includes(transaction.account) && !payee?.transfer_acct;
  });
  const invoiceGroups = buildMonthlyInvoiceGroups(
    selectedCards,
    monthInvoices,
    [...(cardResult.data ?? []), ...cardPreviews],
  );
  const invoiceNames = new Map(
    invoiceGroups.map(group => [group.transaction.id, group.card.name]),
  );
  const transactions = [
    ...(bankResult.data ?? []),
    ...bankPreviews,
    ...invoiceGroups.map(group => group.transaction),
  ].sort((a, b) => b.date.localeCompare(a.date));
  const visibleTransactions = transactions.filter(
    transaction => !transaction.is_parent,
  );
  const incomeCleared = visibleTransactions
    .filter(transaction => transaction.amount > 0 && transaction.cleared)
    .reduce((sum, transaction) => sum + transaction.amount, 0);
  const incomeUncleared = visibleTransactions
    .filter(transaction => transaction.amount > 0 && !transaction.cleared)
    .reduce((sum, transaction) => sum + transaction.amount, 0);
  const expenseCleared = visibleTransactions
    .filter(transaction => transaction.amount < 0 && transaction.cleared)
    .reduce((sum, transaction) => sum + Math.abs(transaction.amount), 0);
  const expenseUncleared = visibleTransactions
    .filter(transaction => transaction.amount < 0 && !transaction.cleared)
    .reduce((sum, transaction) => sum + Math.abs(transaction.amount), 0);

  function setFilter(name: string, value: string) {
    setParams(
      previous => {
        if (value) previous.set(name, value);
        else previous.delete(name);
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
    if (categoryFilter) query.set('category', categoryFilter);
    if (search) query.set('search', search);
    void navigate(
      `/accounts/${group.card.card_account_id}?${query.toString()}`,
    );
  }

  const selectStyle = {
    flex: 1,
    minWidth: 0,
    minHeight: styles.mobileMinHeight,
    borderRadius: 6,
    border: `1px solid ${theme.formInputBorder}`,
    backgroundColor: theme.formInputBackground,
    color: theme.formInputText,
    padding: '0 8px',
  };

  if (previewError) {
    throw previewError;
  }

  return (
    <TransactionListWithBalances
      isLoading={
        accountsPending ||
        cardsPending ||
        invoicesPending ||
        payeesPending ||
        previewsPending ||
        bankResult.isPending ||
        cardResult.isPending
      }
      transactions={transactions}
      balance={bindings.allAccountBalance()}
      showBalance={false}
      headerContent={
        <View
          data-testid="monthly-transaction-filters"
          style={{ alignItems: 'center', gap: 8, padding: '0 10px' }}
        >
          <View data-vrt-mask="true">
            <HomeMonthPicker month={month} onChange={setBalanceMonth} />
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
                  {formatAccountAmount(incomeCleared + incomeUncleared, format)}
                </FinancialText>
              </PrivacyFilter>
              <View
                style={{
                  width: '100%',
                  flexDirection: 'row',
                  justifyContent: 'space-between',
                  gap: 4,
                  fontSize: 10,
                  color: theme.pageTextSubdued,
                }}
              >
                <View style={{ alignItems: 'center' }}>
                  <View>
                    <Trans>Efetivada</Trans>
                  </View>
                  <Text style={{ color: theme.pageText, fontWeight: 700 }}>
                    {formatAccountAmount(incomeCleared, format)}
                  </Text>
                </View>
                <View style={{ alignItems: 'center' }}>
                  <View>
                    <Trans>Não efetivada</Trans>
                  </View>
                  <Text style={{ color: theme.pageText, fontWeight: 700 }}>
                    {formatAccountAmount(incomeUncleared, format)}
                  </Text>
                </View>
              </View>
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
                  {formatAccountAmount(
                    expenseCleared + expenseUncleared,
                    format,
                  )}
                </FinancialText>
              </PrivacyFilter>
              <View
                style={{
                  width: '100%',
                  flexDirection: 'row',
                  justifyContent: 'space-between',
                  gap: 4,
                  fontSize: 10,
                  color: theme.pageTextSubdued,
                }}
              >
                <View style={{ alignItems: 'center' }}>
                  <View>
                    <Trans>Efetivada</Trans>
                  </View>
                  <Text style={{ color: theme.pageText, fontWeight: 700 }}>
                    {formatAccountAmount(expenseCleared, format)}
                  </Text>
                </View>
                <View style={{ alignItems: 'center' }}>
                  <View>
                    <Trans>Não efetivada</Trans>
                  </View>
                  <Text style={{ color: theme.pageText, fontWeight: 700 }}>
                    {formatAccountAmount(expenseUncleared, format)}
                  </Text>
                </View>
              </View>
            </View>
          </View>
          {previewTransactions.length > 0 && (
            <View
              data-testid="monthly-pending"
              style={{
                width: '100%',
                gap: 6,
                marginBottom: 8,
              }}
            >
              <Text style={{ fontSize: 17, fontWeight: 700 }}>
                <Trans>Pendentes</Trans>
              </Text>
              {previewTransactions.slice(0, 5).map(transaction => (
                <View
                  key={transaction.id}
                  style={{
                    minHeight: 54,
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '8px 12px',
                    borderWidth: 1,
                    borderColor: theme.tableBorder,
                    borderRadius: 12,
                    backgroundColor: theme.tableRowHeaderBackground,
                  }}
                >
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={{ fontWeight: 700 }}>
                      {transaction.notes || t('Scheduled transaction')}
                    </Text>
                    <Text
                      style={{ color: theme.pageTextSubdued, fontSize: 11 }}
                    >
                      {transaction.date}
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
                </View>
              ))}
            </View>
          )}
          <View style={{ width: '100%', flexDirection: 'row', gap: 8 }}>
            <select
              aria-label={t('Account')}
              value={accountFilter}
              onChange={event =>
                setFilter('account', event.currentTarget.value)
              }
              style={selectStyle}
            >
              <option value="">{t('All accounts')}</option>
              {[
                ...accounts.filter(
                  account =>
                    account.id === accountFilter &&
                    normalAccounts.some(normal => normal.id === account.id),
                ),
                ...normalAccounts.filter(
                  account => account.id !== accountFilter,
                ),
              ].map(account => (
                <option key={account.id} value={account.id}>
                  {account.name}
                </option>
              ))}
            </select>
            <select
              aria-label={t('Category')}
              value={categoryFilter}
              onChange={event =>
                setFilter('category', event.currentTarget.value)
              }
              style={selectStyle}
            >
              <option value="">{t('All categories')}</option>
              {categories.map(category => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </select>
          </View>
        </View>
      }
      searchPlaceholder={t('Search All Accounts')}
      onSearch={setSearch}
      isLoadingMore={false}
      onLoadMore={() => {}}
      onOpenTransaction={onOpenTransaction}
      invoiceNames={invoiceNames}
      onOpenInvoice={openInvoice}
      showAccountName
      showMakeTransfer
    />
  );
}
