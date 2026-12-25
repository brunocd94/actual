import type { ReactNode } from 'react';
import { Trans } from 'react-i18next';

import { theme } from '@myfinances/components/theme';
import { View } from '@myfinances/components/view';
import * as monthUtils from '@myfinances/core/shared/months';

import { useMonthTotals } from '#components/mobile/budget/planning/useMonthTotals';
import { useLocale } from '#hooks/useLocale';

import { Amount } from './home/Amount';
import { HomeCard } from './home/HomeCard';
import { useMonthProjections } from './useMonthProjections';

const CHART_HEIGHT = 90;
const DELTA_HEIGHT = 18;

// Income and expenses side by side for the last three months.
export function HomeMonthlyComparison({ month }: { month: string }) {
  const locale = useLocale();
  const months = [2, 1, 0].map(offset => monthUtils.subMonths(month, offset));
  const { data: totals = [] } = useMonthTotals(months);
  const projections = useMonthProjections(months);
  const columns = totals.map(total => {
    const projection = projections[months.indexOf(total.month)];
    return {
      ...total,
      expected: {
        income: projection?.income ?? 0,
        expenses: (projection?.expenses ?? 0) + total.unpaid,
      },
    };
  });
  const max = Math.max(
    1,
    ...columns.flatMap(column => [
      column.income + column.expected.income,
      column.spent + column.expected.expenses,
    ]),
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
        <Legend color={theme.pageTextSubdued} isProjected>
          <Trans>Não efetivada</Trans>
        </Legend>
      </View>
      <View style={{ flexDirection: 'row', gap: 4 }}>
        {columns.map(total => (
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
                  projected={total.expected.income / max}
                  color={theme.reportsNumberPositive}
                />
                <Bar
                  height={total.spent / max}
                  projected={total.expected.expenses / max}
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
            {total.expected.income > 0 && (
              <ProjectedAmount
                value={total.expected.income}
                color={theme.reportsNumberPositive}
              />
            )}
            <Amount
              value={total.spent}
              style={{ fontSize: 11, color: theme.reportsNumberNegative }}
            />
            {total.expected.expenses > 0 && (
              <ProjectedAmount
                value={total.expected.expenses}
                color={theme.reportsNumberNegative}
              />
            )}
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

// Expected money, on top of what was confirmed.
function ProjectedAmount({ value, color }: { value: number; color: string }) {
  return (
    <View
      data-testid="home-comparison-projected"
      style={{
        border: `1px dotted ${color}`,
        borderRadius: 4,
        padding: '0 4px',
      }}
    >
      <Amount value={value} style={{ fontSize: 10, color }} />
    </View>
  );
}

function getProjectedStyle(color: string) {
  return {
    border: `2px dotted ${color}`,
    backgroundColor: `color-mix(in srgb, ${color} 25%, transparent)`,
    boxSizing: 'border-box' as const,
  };
}

function Bar({
  height,
  projected,
  color,
}: {
  height: number;
  projected: number;
  color: string;
}) {
  return (
    <View style={{ width: 24, gap: 1 }}>
      {projected > 0 && (
        <View
          style={{
            ...getProjectedStyle(color),
            height: Math.max(6, Math.round(projected * CHART_HEIGHT)),
            borderRadius: '4px 4px 0 0',
          }}
        />
      )}
      <View
        style={{
          height: Math.max(2, Math.round(height * CHART_HEIGHT)),
          borderRadius: projected > 0 ? 0 : '4px 4px 0 0',
          backgroundColor: color,
        }}
      />
    </View>
  );
}

function Legend({
  color,
  isProjected = false,
  children,
}: {
  color: string;
  isProjected?: boolean;
  children: ReactNode;
}) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
      <View
        style={{
          width: 10,
          height: 10,
          borderRadius: 3,
          ...(isProjected
            ? getProjectedStyle(color)
            : { backgroundColor: color }),
        }}
      />
      {children}
    </View>
  );
}
