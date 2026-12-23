import { useEffect, useMemo, useState } from 'react';
import { Trans, useTranslation } from 'react-i18next';

import { Button } from '@actual-app/components/button';
import { Text } from '@actual-app/components/text';
import { theme } from '@actual-app/components/theme';
import { View } from '@actual-app/components/view';
import * as monthUtils from '@actual-app/core/shared/months';
import { q } from '@actual-app/core/shared/query';
import type {
  CategoryEntity,
  TransactionEntity,
} from '@actual-app/core/types/models';
import { t } from 'i18next';

import { FinancialText } from '#components/FinancialText';
import { MobileBackButton } from '#components/mobile/MobileBackButton';
import { MOBILE_NAV_HEIGHT } from '#components/mobile/MobileNavTabs';
import { MobilePageHeader, Page } from '#components/Page';
import { PrivacyFilter } from '#components/PrivacyFilter';
import { useCategories } from '#hooks/useCategories';
import { useFormat } from '#hooks/useFormat';
import { useLocale } from '#hooks/useLocale';
import { useNavigate } from '#hooks/useNavigate';
import { usePayees } from '#hooks/usePayees';
import { aqlQuery } from '#queries/aqlQuery';
import { formatAccountAmount } from '#util/formatAccountAmount';

export type ExpenseCategoryTotal = {
  categoryId: string;
  name: string;
  amount: number;
};

export function groupExpenseByCategory(
  transactions: readonly TransactionEntity[],
  categories: readonly CategoryEntity[],
  transferPayeeIds: ReadonlySet<string>,
) {
  const totals = new Map<string, number>();
  for (const transaction of transactions) {
    if (
      transaction.amount >= 0 ||
      transaction.category == null ||
      (transaction.payee != null && transferPayeeIds.has(transaction.payee))
    ) {
      continue;
    }
    totals.set(
      transaction.category,
      (totals.get(transaction.category) ?? 0) + Math.abs(transaction.amount),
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
  const { t } = useTranslation();
  const navigate = useNavigate();
  const format = useFormat();
  const locale = useLocale();
  const [month, setMonth] = useState(monthUtils.currentMonth());
  const [transactions, setTransactions] = useState<TransactionEntity[]>([]);
  const [isLoading, setIsLoading] = useState(true);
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

  useEffect(() => {
    let cancelled = false;
    setIsLoading(true);
    void aqlQuery(
      q('transactions')
        .filter({
          $and: [
            { date: { $gte: monthUtils.firstDayOfMonth(month) } },
            { date: { $lte: monthUtils.lastDayOfMonth(month) } },
          ],
        })
        .select('*'),
    ).then(result => {
      if (!cancelled) {
        setTransactions((result.data as TransactionEntity[]) ?? []);
        setIsLoading(false);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [month]);

  const totals = useMemo(
    () => groupExpenseByCategory(transactions, categories, transferPayeeIds),
    [transactions, categories, transferPayeeIds],
  );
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
          flex: 1,
          gap: 12,
          padding: 12,
          paddingBottom: MOBILE_NAV_HEIGHT,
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
                  {percent.toFixed(1)}%
                </Text>
              </View>
            );
          })
        )}
      </View>
    </Page>
  );
}
