import { useEffect, useMemo, useState } from 'react';
import { Trans, useTranslation } from 'react-i18next';

import { Button } from '@actual-app/components/button';
import { Text } from '@actual-app/components/text';
import { theme } from '@actual-app/components/theme';
import { View } from '@actual-app/components/view';
import * as monthUtils from '@actual-app/core/shared/months';
import { q } from '@actual-app/core/shared/query';
import type { TransactionEntity } from '@actual-app/core/types/models';

import { MobileBackButton } from '#components/mobile/MobileBackButton';
import { MobilePageHeader, Page } from '#components/Page';
import { useFormat } from '#hooks/useFormat';
import { useNavigate } from '#hooks/useNavigate';
import { aqlQuery } from '#queries/aqlQuery';
import { formatAccountAmount } from '#util/formatAccountAmount';

export function sumIncomeExpense(transactions: readonly TransactionEntity[]) {
  return transactions.reduce(
    (totals, transaction) => ({
      income: totals.income + (transaction.amount > 0 ? transaction.amount : 0),
      expenses:
        totals.expenses +
        (transaction.amount < 0 ? Math.abs(transaction.amount) : 0),
    }),
    { income: 0, expenses: 0 },
  );
}

export function MonthlyComparisonPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const format = useFormat();
  const [month, setMonth] = useState(monthUtils.currentMonth());
  const [transactions, setTransactions] = useState<TransactionEntity[]>([]);
  const [previousTransactions, setPreviousTransactions] = useState<
    TransactionEntity[]
  >([]);

  useEffect(() => {
    let cancelled = false;
    const loadMonth = async (target: string) => {
      const result = await aqlQuery(
        q('transactions')
          .filter({
            $and: [
              { date: { $gte: monthUtils.firstDayOfMonth(target) } },
              { date: { $lte: monthUtils.lastDayOfMonth(target) } },
            ],
          })
          .select('*'),
      );
      return (result.data as TransactionEntity[]) ?? [];
    };
    void Promise.all([
      loadMonth(month),
      loadMonth(monthUtils.subMonths(month, 1)),
    ]).then(([current, previous]) => {
      if (!cancelled) {
        setTransactions(current);
        setPreviousTransactions(previous);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [month]);

  const current = useMemo(() => sumIncomeExpense(transactions), [transactions]);
  const previous = useMemo(
    () => sumIncomeExpense(previousTransactions),
    [previousTransactions],
  );

  const diff = (currentValue: number, previousValue: number) =>
    previousValue === 0 ? currentValue : currentValue - previousValue;

  return (
    <Page
      header={
        <MobilePageHeader
          title={t('Comparação mensal')}
          leftContent={<MobileBackButton onPress={() => navigate(-1)} />}
        />
      }
      padding={0}
    >
      <View style={{ flex: 1, gap: 12, padding: 12 }}>
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <Button
            variant="bare"
            onPress={() =>
              setMonth(current => monthUtils.subMonths(current, 1))
            }
          >
            ‹
          </Button>
          <Text style={{ fontWeight: 700 }}>
            {monthUtils.formatMonthYear(month)}
          </Text>
          <Button
            variant="bare"
            onPress={() =>
              setMonth(current => monthUtils.addMonths(current, 1))
            }
          >
            ›
          </Button>
        </View>

        {[
          {
            id: 'income',
            label: <Trans>Income</Trans>,
            current: current.income,
            previous: previous.income,
            positive: true,
          },
          {
            id: 'expenses',
            label: <Trans>Expenses</Trans>,
            current: current.expenses,
            previous: previous.expenses,
            positive: false,
          },
        ].map(row => {
          const difference = diff(row.current, row.previous);
          return (
            <View
              key={row.id}
              style={{
                gap: 6,
                padding: 12,
                borderWidth: 1,
                borderColor: theme.settingsCardBorder,
                borderRadius: 12,
                backgroundColor: theme.settingsCardBackground,
              }}
            >
              <Text style={{ fontWeight: 700 }}>{row.label}</Text>
              <Text>
                <Trans>Current:</Trans>{' '}
                {formatAccountAmount(row.current, format)}
              </Text>
              <Text style={{ color: theme.pageTextSubdued }}>
                <Trans>Previous:</Trans>{' '}
                {formatAccountAmount(row.previous, format)}
              </Text>
              <Text
                style={{
                  color:
                    difference >= 0
                      ? row.positive
                        ? theme.reportsNumberPositive
                        : theme.reportsNumberNegative
                      : theme.pageTextSubdued,
                  fontWeight: 700,
                }}
              >
                <Trans>Difference:</Trans> {difference >= 0 ? '+' : ''}
                {formatAccountAmount(difference, format)}
              </Text>
            </View>
          );
        })}
      </View>
    </Page>
  );
}
