import { useState } from 'react';
import { Trans, useTranslation } from 'react-i18next';

import { Button } from '@actual-app/components/button';
import { Text } from '@actual-app/components/text';
import { theme } from '@actual-app/components/theme';
import { View } from '@actual-app/components/view';
import * as monthUtils from '@actual-app/core/shared/months';
import { useQuery } from '@tanstack/react-query';

import { budgetBoundsQueries } from '#budget';
import { useCategories } from '#hooks/useCategories';
import { useLocale } from '#hooks/useLocale';
import { getSavingsRate } from '#util/planning';

import { Money } from './Money';
import { planningCardStyle, planningViewStyle } from './styles';
import { useMonthTotals } from './useMonthTotals';
import type { MonthTotals } from './useMonthTotals';

const CHART_HEIGHT = 110;

export function EvolutionView() {
  const [monthCount, setMonthCount] = useState(6);
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const { data: bounds } = useQuery(budgetBoundsQueries.bounds());
  const currentMonth = monthUtils.currentMonth();
  const months = bounds
    ? Array.from({ length: monthCount }, (_, index) =>
        monthUtils.subMonths(currentMonth, monthCount - 1 - index),
      ).filter(month => month >= bounds.start)
    : [];
  const totals = useMonthTotals(months);

  if (!bounds || totals.isPending) {
    return (
      <View style={planningViewStyle}>
        <Trans>Loading...</Trans>
      </View>
    );
  }

  return (
    <View style={planningViewStyle} data-testid="planning-evolution">
      <View style={{ flexDirection: 'row', flexShrink: 0, gap: 8 }}>
        {[6, 12].map(count => (
          <Button
            key={count}
            variant={count === monthCount ? 'primary' : 'normal'}
            aria-pressed={count === monthCount}
            onPress={() => setMonthCount(count)}
            style={{ flex: 1 }}
          >
            <Trans count={count}>{{ count }} meses</Trans>
          </Button>
        ))}
      </View>
      <PlannedVersusSpent totals={totals.data ?? []} />
      <CategoryChanges
        totals={totals.data ?? []}
        selectedId={categoryId}
        onSelect={id => setCategoryId(id === categoryId ? null : id)}
      />
    </View>
  );
}

function Bars({
  months,
  series,
}: {
  months: string[];
  series: { id: string; color: string; values: number[] }[];
}) {
  const locale = useLocale();
  const max = Math.max(1, ...series.flatMap(item => item.values));

  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 4 }}>
      {months.map((month, index) => (
        <View
          key={month}
          style={{ flex: 1, minWidth: 0, alignItems: 'center' }}
        >
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'flex-end',
              justifyContent: 'center',
              alignSelf: 'stretch',
              height: CHART_HEIGHT,
              gap: 2,
            }}
          >
            {series.map(item => (
              <View
                key={item.id}
                style={{
                  flex: 1,
                  maxWidth: 14,
                  height: Math.max(
                    2,
                    Math.round(
                      (Math.max(0, item.values[index]) / max) * CHART_HEIGHT,
                    ),
                  ),
                  borderRadius: '3px 3px 0 0',
                  backgroundColor: item.color,
                }}
              />
            ))}
          </View>
          <Text style={{ fontSize: 9, color: theme.pageTextSubdued }}>
            {monthUtils.format(month, 'MMM', locale)}
          </Text>
        </View>
      ))}
    </View>
  );
}

function PlannedVersusSpent({ totals }: { totals: MonthTotals[] }) {
  const { t } = useTranslation();
  const income = totals.reduce((sum, item) => sum + item.income, 0);
  const spent = totals.reduce((sum, item) => sum + item.spent, 0);
  const rate = getSavingsRate(income, spent);
  const legend = [
    { id: 'planned', label: t('Planejado'), color: theme.pageTextSubdued },
    { id: 'spent', label: t('Gasto'), color: theme.reportsNumberNegative },
  ];

  return (
    <View style={planningCardStyle}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Text style={{ fontWeight: 700 }}>
          <Trans>Planejado × gasto</Trans>
        </Text>
        <View style={{ flexDirection: 'row', gap: 10, fontSize: 11 }}>
          {legend.map(item => (
            <View
              key={item.id}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}
            >
              <View
                style={{
                  width: 8,
                  height: 8,
                  borderRadius: 2,
                  backgroundColor: item.color,
                }}
              />
              <Text>{item.label}</Text>
            </View>
          ))}
        </View>
      </View>
      <Bars
        months={totals.map(item => item.month)}
        series={[
          {
            id: 'planned',
            color: theme.pageTextSubdued,
            values: totals.map(item => item.budgeted),
          },
          {
            id: 'spent',
            color: theme.reportsNumberNegative,
            values: totals.map(item => item.spent),
          },
        ]}
      />
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Text>
          <Trans>Poupado no período</Trans>
        </Text>
        <Text style={{ fontWeight: 700 }}>
          {rate == null ? t('Sem receitas') : `${rate}%`}
        </Text>
      </View>
    </View>
  );
}

function CategoryChanges({
  totals,
  selectedId,
  onSelect,
}: {
  totals: MonthTotals[];
  selectedId: string | null;
  onSelect: (id: string) => void;
}) {
  const { t } = useTranslation();
  const { data: { list: categories } = { list: [] } } = useCategories();
  const current = totals.at(-1);
  const previous = totals.at(-2);

  const changes = categories
    .filter(category => !category.is_income)
    .map(category => ({
      id: category.id,
      name: category.name,
      change:
        (current?.categories[category.id] ?? 0) -
        (previous?.categories[category.id] ?? 0),
    }))
    .filter(item => item.change !== 0)
    .sort((left, right) => right.change - left.change);
  const groups = [
    {
      id: 'up',
      title: t('Mais subiram'),
      items: changes.filter(item => item.change > 0).slice(0, 3),
    },
    {
      id: 'down',
      title: t('Mais caíram'),
      items: changes
        .filter(item => item.change < 0)
        .slice(-3)
        .reverse(),
    },
  ];

  return (
    <View style={planningCardStyle}>
      <Text style={{ fontWeight: 700 }}>
        <Trans>Categorias: este mês × mês anterior</Trans>
      </Text>
      {!previous || changes.length === 0 ? (
        <Text style={{ color: theme.pageTextSubdued }}>
          <Trans>Ainda não há meses suficientes para comparar.</Trans>
        </Text>
      ) : (
        groups
          .filter(group => group.items.length > 0)
          .map(group => (
            <View key={group.id} style={{ gap: 6 }}>
              <Text style={{ fontSize: 12, color: theme.pageTextSubdued }}>
                {group.title}
              </Text>
              {group.items.map(item => (
                <View key={item.id} style={{ gap: 6 }}>
                  <Button
                    variant="bare"
                    aria-expanded={selectedId === item.id}
                    onPress={() => onSelect(item.id)}
                    style={{
                      padding: '0 2px',
                      justifyContent: 'space-between',
                    }}
                  >
                    <Text>{item.name}</Text>
                    <Money
                      value={item.change}
                      style={{
                        color:
                          item.change > 0
                            ? theme.reportsNumberNegative
                            : theme.reportsNumberPositive,
                      }}
                    />
                  </Button>
                  {selectedId === item.id && (
                    <Bars
                      months={totals.map(total => total.month)}
                      series={[
                        {
                          id: item.id,
                          color: theme.reportsNumberNegative,
                          values: totals.map(
                            total => total.categories[item.id] ?? 0,
                          ),
                        },
                      ]}
                    />
                  )}
                </View>
              ))}
            </View>
          ))
      )}
    </View>
  );
}
