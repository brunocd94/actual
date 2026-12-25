import { useEffect, useMemo, useState } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router';

import { Button } from '@myfinances/components/button';
import { Text } from '@myfinances/components/text';
import { theme } from '@myfinances/components/theme';
import { View } from '@myfinances/components/view';
import * as monthUtils from '@myfinances/core/shared/months';
import { q } from '@myfinances/core/shared/query';
import type { CategoryEntity } from '@myfinances/core/types/models';
import { t } from 'i18next';

import { FinancialText } from '#components/FinancialText';
import { MobileBackButton } from '#components/mobile/MobileBackButton';
import { mobileNavClearance } from '#components/mobile/MobileNavTabs';
import { MobilePageHeader, Page } from '#components/Page';
import { PrivacyFilter } from '#components/PrivacyFilter';
import { useCreditCardInvoices, useCreditCards } from '#credit-cards';
import { useAccounts } from '#hooks/useAccounts';
import { useCategories } from '#hooks/useCategories';
import { useFormat } from '#hooks/useFormat';
import { useLocale } from '#hooks/useLocale';
import { useNavigate } from '#hooks/useNavigate';
import { usePayees } from '#hooks/usePayees';
import { aqlQuery } from '#queries/aqlQuery';
import { formatAccountAmount } from '#util/formatAccountAmount';

import { buildCardEntriesByDueDate } from './expenseByCategory';
import type { CardPurchase, ExpenseEntry } from './expenseByCategory';

export type ExpenseCategoryTotal = {
  categoryId: string;
  name: string;
  amount: number;
};

export function groupExpenseByCategory(
  transactions: readonly ExpenseEntry[],
  categories: readonly CategoryEntity[],
  transferPayeeIds: ReadonlySet<string>,
) {
  const totals = new Map<string, number>();
  for (const transaction of transactions) {
    if (
      transaction.amount >= 0 ||
      (transaction.payee != null && transferPayeeIds.has(transaction.payee))
    ) {
      continue;
    }
    const categoryId = transaction.category ?? '';
    totals.set(
      categoryId,
      (totals.get(categoryId) ?? 0) + Math.abs(transaction.amount),
    );
  }
  return [...totals.entries()]
    .map(([categoryId, amount]) => ({
      categoryId,
      name:
        categories.find(category => category.id === categoryId)?.name ??
        t('Uncategorized'),
      amount,
    }))
    .sort((left, right) => right.amount - left.amount);
}

export function ExpenseChartPage() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const format = useFormat();
  const locale = useLocale();
  const [searchParams] = useSearchParams();
  const [month, setMonth] = useState(
    searchParams.get('month') ?? monthUtils.currentMonth(),
  );
  const [dateBasis, setDateBasis] = useState<'due' | 'purchase'>('due');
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
          })
          .select('*'),
      ),
      aqlQuery(
        q('transactions')
          .filter({
            $and: inMonth,
            account: { $oneof: moneyAccounts },
            'account.offbudget': false,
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
  const total = totals.reduce((sum, item) => sum + item.amount, 0);

  return (
    <Page
      header={
        <MobilePageHeader
          title={t('Despesas por categoria')}
          leftContent={<MobileBackButton onPress={() => navigate(-1)} />}
        />
      }
      padding={0}
    >
      <View
        style={{
          // Grows with its content, so the page scrolls past the navigation.
          flexShrink: 0,
          gap: 12,
          padding: 12,
          paddingBottom: mobileNavClearance(12),
        }}
      >
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <Button
            variant="bare"
            aria-label={t('Previous month')}
            onPress={() =>
              setMonth(current => monthUtils.subMonths(current, 1))
            }
          >
            ‹
          </Button>
          <Text
            style={{
              fontSize: 17,
              fontWeight: 700,
              textTransform: 'capitalize',
            }}
          >
            {monthUtils.formatMonthYear(month, locale)}
          </Text>
          <Button
            variant="bare"
            aria-label={t('Next month')}
            onPress={() =>
              setMonth(current => monthUtils.addMonths(current, 1))
            }
          >
            ›
          </Button>
        </View>

        <View style={{ flexDirection: 'row', gap: 8 }}>
          {(
            [
              ['due', t('Vencimento')],
              ['purchase', t('Data da compra')],
            ] as const
          ).map(([basis, label]) => (
            <Button
              key={basis}
              variant={dateBasis === basis ? 'primary' : 'normal'}
              aria-pressed={dateBasis === basis}
              onPress={() => setDateBasis(basis)}
              style={{ flex: 1, minHeight: 36 }}
            >
              {label}
            </Button>
          ))}
        </View>

        <View
          style={{
            alignItems: 'center',
            padding: 16,
            borderWidth: 1,
            borderColor: theme.settingsCardBorder,
            borderRadius: 14,
            backgroundColor: theme.settingsCardBackground,
          }}
        >
          <Text style={{ color: theme.pageTextSubdued }}>
            <Trans>Total em despesas</Trans>
          </Text>
          <PrivacyFilter>
            <FinancialText
              data-testid="expense-chart-total"
              style={{
                fontSize: 26,
                fontWeight: 700,
                color: theme.reportsNumberNegative,
              }}
            >
              {formatAccountAmount(total, format)}
            </FinancialText>
          </PrivacyFilter>
        </View>

        {isLoading ? (
          <Text style={{ color: theme.pageTextSubdued }}>
            <Trans>Loading...</Trans>
          </Text>
        ) : totals.length === 0 ? (
          <View
            style={{
              alignItems: 'center',
              padding: 24,
              borderWidth: 1,
              borderColor: theme.settingsCardBorder,
              borderRadius: 14,
              backgroundColor: theme.settingsCardBackground,
            }}
          >
            <Text style={{ color: theme.pageTextSubdued }}>
              <Trans>Nenhuma despesa neste mês</Trans>
            </Text>
          </View>
        ) : (
          totals.map(item => {
            const percent = total > 0 ? (item.amount / total) * 100 : 0;
            return (
              <View
                key={item.categoryId}
                style={{
                  gap: 6,
                  padding: 12,
                  borderWidth: 1,
                  borderColor: theme.settingsCardBorder,
                  borderRadius: 12,
                  backgroundColor: theme.settingsCardBackground,
                }}
              >
                <View
                  style={{
                    flexDirection: 'row',
                    justifyContent: 'space-between',
                    gap: 8,
                  }}
                >
                  <Text style={{ fontWeight: 700 }}>{item.name}</Text>
                  <Text style={{ fontWeight: 700 }}>
                    {formatAccountAmount(item.amount, format)}
                  </Text>
                </View>
                <View
                  style={{
                    height: 8,
                    borderRadius: 999,
                    backgroundColor: theme.tableBorder,
                    overflow: 'hidden',
                  }}
                >
                  <View
                    style={{
                      width: `${Math.max(2, percent)}%`,
                      height: '100%',
                      borderRadius: 999,
                      backgroundColor: theme.accent,
                    }}
                  />
                </View>
                <Text style={{ color: theme.pageTextSubdued, fontSize: 12 }}>
                  {percent.toLocaleString(i18n.language, {
                    minimumFractionDigits: 1,
                    maximumFractionDigits: 1,
                  })}
                  %
                </Text>
              </View>
            );
          })
        )}
      </View>
    </Page>
  );
}
