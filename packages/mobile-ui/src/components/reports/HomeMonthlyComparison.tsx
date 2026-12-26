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

// The room kept after the longest bar for its value.
const LABEL_WIDTH = 96;

// Income and expenses of the last three months, confirmed and not.
export function HomeMonthlyComparison({ month }: { month: string }) {
  const locale = useLocale();
  const months = [2, 1, 0].map(offset => monthUtils.subMonths(month, offset));
  const { data: totals = [] } = useMonthTotals(months);
  const projections = useMonthProjections(months);
  const rows = totals.map(total => {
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
    ...rows.flatMap(row => [
      row.income,
      row.expected.income,
      row.spent,
      row.expected.expenses,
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
      {rows.map(row => {
        const confirmed = row.income - row.spent;
        const hasExpected =
          row.expected.income > 0 || row.expected.expenses > 0;

        return (
          <View
            key={row.month}
            data-testid="home-comparison-month"
            style={{
              gap: 3,
              paddingTop: 8,
              borderTop: `1px solid ${theme.settingsCardBorder}`,
            }}
          >
            <View style={{ fontSize: 12, fontWeight: 700 }}>
              {monthUtils.format(row.month, 'MMM/yy', locale)}
            </View>
            <Bar
              value={row.income}
              max={max}
              color={theme.reportsNumberPositive}
            />
            {row.expected.income > 0 && (
              <Bar
                value={row.expected.income}
                max={max}
                color={theme.reportsNumberPositive}
                isProjected
              />
            )}
            <Bar
              value={row.spent}
              max={max}
              color={theme.reportsNumberNegative}
            />
            {row.expected.expenses > 0 && (
              <Bar
                value={row.expected.expenses}
                max={max}
                color={theme.reportsNumberNegative}
                isProjected
              />
            )}
            <Difference
              label={<Trans>Diferença só das efetivadas</Trans>}
              value={confirmed}
            />
            {hasExpected && (
              <Difference
                label={<Trans>Diferença com as não efetivadas</Trans>}
                value={confirmed + row.expected.income - row.expected.expenses}
              />
            )}
          </View>
        );
      })}
    </HomeCard>
  );
}

// Income minus expenses of the month.
function Difference({ label, value }: { label: ReactNode; value: number }) {
  return (
    <View
      data-testid="home-comparison-delta"
      style={{
        flexDirection: 'row',
        justifyContent: 'space-between',
        gap: 8,
        fontSize: 12,
        color: theme.pageTextSubdued,
      }}
    >
      <View>{label}</View>
      <Amount
        value={value}
        style={{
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

function getProjectedStyle(color: string) {
  return {
    border: `2px dotted ${color}`,
    backgroundColor: `color-mix(in srgb, ${color} 25%, transparent)`,
    boxSizing: 'border-box' as const,
  };
}

// A horizontal bar with its value written at the end.
function Bar({
  value,
  max,
  color,
  isProjected = false,
}: {
  value: number;
  max: number;
  color: string;
  isProjected?: boolean;
}) {
  return (
    <View
      data-testid={isProjected ? 'home-comparison-projected' : undefined}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}
    >
      <View
        aria-hidden="true"
        style={{
          width: `calc((100% - ${LABEL_WIDTH}px) * ${value / max})`,
          minWidth: isProjected ? 8 : 2,
          height: 12,
          borderRadius: '0 4px 4px 0',
          ...(isProjected
            ? getProjectedStyle(color)
            : { backgroundColor: color }),
        }}
      />
      <Amount value={value} style={{ fontSize: 11, color }} />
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
