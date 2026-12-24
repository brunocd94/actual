import type { ReactNode } from 'react';
import { Trans } from 'react-i18next';

import { theme } from '@actual-app/components/theme';
import { View } from '@actual-app/components/view';
import * as monthUtils from '@actual-app/core/shared/months';

import { useMonthTotals } from '#components/mobile/budget/planning/useMonthTotals';
import { useLocale } from '#hooks/useLocale';

import { Amount } from './home/Amount';
import { HomeCard } from './home/HomeCard';

const CHART_HEIGHT = 90;
const DELTA_HEIGHT = 18;

// Income and expenses side by side for the last three months.
export function HomeMonthlyComparison({ month }: { month: string }) {
  const locale = useLocale();
  const months = [2, 1, 0].map(offset => monthUtils.subMonths(month, offset));
  const { data: totals = [] } = useMonthTotals(months);
  const max = Math.max(
    1,
    ...totals.flatMap(total => [total.income, total.spent]),
  );

  return (
    <HomeCard
      testId="home-monthly-comparison"
      title={<Trans>Comparação mensal</Trans>}
    >
      <View
        style={{
          flexDirection: 'row',
          justifyContent: 'center',
          gap: 16,
          fontSize: 11,
          color: theme.pageTextSubdued,
        }}
      >
        <Legend color={theme.reportsNumberPositive}>
          <Trans>Receitas</Trans>
        </Legend>
        <Legend color={theme.reportsNumberNegative}>
          <Trans>Despesas</Trans>
        </Legend>
      </View>
      <View style={{ flexDirection: 'row', gap: 4 }}>
        {totals.map(total => (
          <View
            key={total.month}
            data-testid="home-comparison-month"
            style={{ flex: 1, minWidth: 0, alignItems: 'center', gap: 2 }}
          >
            <View
              style={{
                height: CHART_HEIGHT + DELTA_HEIGHT,
                justifyContent: 'flex-end',
                alignItems: 'center',
                gap: 2,
              }}
            >
              <Delta value={total.income - total.spent} />
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'flex-end',
                  gap: 4,
                }}
              >
                <Bar
                  height={total.income / max}
                  color={theme.reportsNumberPositive}
                />
                <Bar
                  height={total.spent / max}
                  color={theme.reportsNumberNegative}
                />
              </View>
            </View>
            <View style={{ fontSize: 12, fontWeight: 700 }}>
              {monthUtils.format(total.month, 'MMM', locale)}
            </View>
            <Amount
              value={total.income}
              style={{ fontSize: 11, color: theme.reportsNumberPositive }}
            />
            <Amount
              value={total.spent}
              style={{ fontSize: 11, color: theme.reportsNumberNegative }}
            />
          </View>
        ))}
      </View>
    </HomeCard>
  );
}

// Income minus expenses of the month, above its bars.
function Delta({ value }: { value: number }) {
  return (
    <View data-testid="home-comparison-delta">
      <Amount
        value={value}
        style={{
          fontSize: 11,
          fontWeight: 700,
          color:
            value < 0
              ? theme.reportsNumberNegative
              : theme.reportsNumberPositive,
        }}
      />
    </View>
  );
}

function Bar({ height, color }: { height: number; color: string }) {
  return (
    <View
      style={{
        width: 24,
        height: Math.max(2, Math.round(height * CHART_HEIGHT)),
        borderRadius: '4px 4px 0 0',
        backgroundColor: color,
      }}
    />
  );
}

function Legend({ color, children }: { color: string; children: ReactNode }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
      <View
        style={{
          width: 8,
          height: 8,
          borderRadius: 8,
          backgroundColor: color,
        }}
      />
      {children}
    </View>
  );
}
