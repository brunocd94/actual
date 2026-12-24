import { Trans, useTranslation } from 'react-i18next';

import { theme } from '@actual-app/components/theme';
import { View } from '@actual-app/components/view';
import * as monthUtils from '@actual-app/core/shared/months';
import { q } from '@actual-app/core/shared/query';

import { FinancialText } from '#components/FinancialText';
import { PrivacyFilter } from '#components/PrivacyFilter';
import { useFormat } from '#hooks/useFormat';
import { useLocale } from '#hooks/useLocale';
import { useSheetValue } from '#hooks/useSheetValue';
import { formatAccountAmount } from '#util/formatAccountAmount';

const CHART_HEIGHT = 90;

// Transfers only move money around, and the starting balance is not income.
function monthQuery(month: string) {
  return q('transactions').filter({
    $and: [
      { date: { $gte: monthUtils.firstDayOfMonth(month) } },
      { date: { $lte: monthUtils.lastDayOfMonth(month) } },
    ],
    'account.offbudget': false,
    'payee.transfer_acct': null,
    starting_balance_flag: false,
  });
}

export function HomeMonthlyComparison({ month }: { month: string }) {
  const { t } = useTranslation();
  const format = useFormat();
  const locale = useLocale();
  const previousMonth = monthUtils.subMonths(month, 1);

  const income = useSheetValue<'balance', 'selected-balance-comparison-income'>(
    {
      name: 'selected-balance-comparison-income',
      query: monthQuery(month)
        .filter({ amount: { $gt: 0 } })
        .calculate({ $sum: '$amount' }),
    },
  );
  const previousIncome = useSheetValue<
    'balance',
    'selected-balance-comparison-previous-income'
  >({
    name: 'selected-balance-comparison-previous-income',
    query: monthQuery(previousMonth)
      .filter({ amount: { $gt: 0 } })
      .calculate({ $sum: '$amount' }),
  });
  const expenses = useSheetValue<
    'balance',
    'selected-balance-comparison-expenses'
  >({
    name: 'selected-balance-comparison-expenses',
    query: monthQuery(month)
      .filter({ amount: { $lt: 0 } })
      .calculate({ $sum: '$amount' }),
  });
  const previousExpenses = useSheetValue<
    'balance',
    'selected-balance-comparison-previous-expenses'
  >({
    name: 'selected-balance-comparison-previous-expenses',
    query: monthQuery(previousMonth)
      .filter({ amount: { $lt: 0 } })
      .calculate({ $sum: '$amount' }),
  });

  const groups = [
    {
      id: 'income',
      label: t('Receitas'),
      color: theme.reportsNumberPositive,
      current: Math.abs(income ?? 0),
      previous: Math.abs(previousIncome ?? 0),
    },
    {
      id: 'expenses',
      label: t('Despesas'),
      color: theme.reportsNumberNegative,
      current: Math.abs(expenses ?? 0),
      previous: Math.abs(previousExpenses ?? 0),
    },
  ];
  const max = Math.max(
    1,
    ...groups.flatMap(group => [group.current, group.previous]),
  );
  const monthName = (value: string) => monthUtils.format(value, 'MMM', locale);

  return (
    <View
      data-testid="home-monthly-comparison"
      style={{
        flexShrink: 0,
        gap: 8,
        padding: 12,
        margin: '4px 0',
        border: `1px solid ${theme.settingsCardBorder}`,
        borderRadius: 10,
        backgroundColor: theme.settingsCardBackground,
      }}
    >
      <View style={{ fontWeight: 700 }}>
        <Trans>Comparação mensal</Trans>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 12 }}>
        {groups.map(group => {
          const difference = group.current - group.previous;
          return (
            <View
              key={group.id}
              style={{ flex: 1, minWidth: 0, alignItems: 'center', gap: 4 }}
            >
              <View
                style={{
                  flexDirection: 'row',
                  justifyContent: 'center',
                  alignItems: 'flex-end',
                  alignSelf: 'stretch',
                  gap: 8,
                }}
              >
                {[
                  {
                    month: previousMonth,
                    value: group.previous,
                    opacity: 0.45,
                  },
                  { month, value: group.current, opacity: 1 },
                ].map(bar => (
                  <View
                    key={bar.month}
                    style={{ flex: 1, minWidth: 0, alignItems: 'center' }}
                  >
                    <PrivacyFilter>
                      <FinancialText style={{ fontSize: 10 }}>
                        {formatAccountAmount(bar.value, format)}
                      </FinancialText>
                    </PrivacyFilter>
                    <View
                      style={{
                        width: 28,
                        height: Math.max(
                          2,
                          Math.round((bar.value / max) * CHART_HEIGHT),
                        ),
                        borderRadius: '4px 4px 0 0',
                        backgroundColor: group.color,
                        opacity: bar.opacity,
                      }}
                    />
                    <View
                      style={{ fontSize: 10, color: theme.pageTextSubdued }}
                    >
                      {monthName(bar.month)}
                    </View>
                  </View>
                ))}
              </View>
              <View style={{ fontSize: 12, fontWeight: 700 }}>
                {group.label}
              </View>
              <PrivacyFilter>
                <FinancialText
                  style={{ fontSize: 11, color: theme.pageTextSubdued }}
                >
                  {difference > 0 ? '+' : ''}
                  {formatAccountAmount(difference, format)}
                </FinancialText>
              </PrivacyFilter>
            </View>
          );
        })}
      </View>
    </View>
  );
}
