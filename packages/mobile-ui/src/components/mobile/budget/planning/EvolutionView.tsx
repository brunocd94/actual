import { useState } from 'react';
import type { ReactNode } from 'react';
import { Trans, useTranslation } from 'react-i18next';

import { Button } from '@actual-app/components/button';
import {
  SvgCheveronDown,
  SvgCheveronLeft,
  SvgCheveronRight,
} from '@actual-app/components/icons/v1';
import { Text } from '@actual-app/components/text';
import { theme } from '@actual-app/components/theme';
import { View } from '@actual-app/components/view';
import * as monthUtils from '@actual-app/core/shared/months';
import { useQuery } from '@tanstack/react-query';

import { budgetBoundsQueries } from '#budget';
import { useCategories } from '#hooks/useCategories';
import { useLocale } from '#hooks/useLocale';

import { Money } from './Money';
import { planningCardStyle, planningViewStyle } from './styles';
import { useMonthTotals } from './useMonthTotals';

const VALUE_WIDTH = 62;
const ARROW_WIDTH = 24;

// What was spent in each category group over three months, the current one
// first shown, with the subcategories under each group.
export function EvolutionView() {
  const { t } = useTranslation();
  const locale = useLocale();
  const currentMonth = monthUtils.currentMonth();
  const [lastMonth, setLastMonth] = useState(currentMonth);
  const [openGroups, setOpenGroups] = useState<string[]>([]);
  const { data: bounds } = useQuery(budgetBoundsQueries.bounds());
  const months = [2, 1, 0].map(offset =>
    monthUtils.subMonths(lastMonth, offset),
  );
  const totals = useMonthTotals(months);
  const { data: { grouped } = { grouped: [] } } = useCategories();

  if (totals.isPending) {
    return (
      <View style={planningViewStyle}>
        <Trans>Loading...</Trans>
      </View>
    );
  }

  const data = totals.data ?? [];
  const groups = grouped
    .filter(group => !group.is_income)
    .map(group => {
      const categories = (group.categories ?? [])
        .map(category => ({
          id: category.id,
          name: category.name,
          values: data.map(total => total.categories[category.id] ?? 0),
        }))
        .filter(row => row.values.some(value => value !== 0))
        .sort((left, right) =>
          left.name.localeCompare(right.name, locale.code),
        );
      return {
        id: group.id,
        name: group.name,
        categories,
        values: data.map((_, index) =>
          categories.reduce((sum, row) => sum + row.values[index], 0),
        ),
      };
    })
    .filter(group => group.categories.length > 0)
    .sort((left, right) => left.name.localeCompare(right.name, locale.code));
  const sums = data.map((_, index) =>
    groups.reduce((sum, group) => sum + group.values[index], 0),
  );
  const canGoBack = !bounds || months[0] > bounds.start;
  const canGoForward = lastMonth < currentMonth;

  function toggle(id: string) {
    setOpenGroups(current =>
      current.includes(id)
        ? current.filter(item => item !== id)
        : [...current, id],
    );
  }

  function toCells(values: number[], isStrong = false) {
    return values.map((value, index) => (
      <Money
        key={data[index].month}
        value={value}
        isRounded
        style={{ fontSize: 12, fontWeight: isStrong ? 700 : 400 }}
      />
    ));
  }

  return (
    <View style={planningViewStyle} data-testid="planning-evolution">
      <View style={{ ...planningCardStyle, gap: 0 }}>
        <Text style={{ fontWeight: 700, marginBottom: 6 }}>
          <Trans>Gastos por categoria</Trans>
        </Text>
        <Row
          name=""
          before={
            <Button
              variant="bare"
              aria-label={t('Mês anterior')}
              isDisabled={!canGoBack}
              onPress={() => setLastMonth(monthUtils.subMonths(lastMonth, 1))}
              style={{ width: ARROW_WIDTH, height: 32, padding: 0 }}
            >
              <SvgCheveronLeft width={14} height={14} />
            </Button>
          }
          after={
            <Button
              variant="bare"
              aria-label={t('Próximo mês')}
              isDisabled={!canGoForward}
              onPress={() => setLastMonth(monthUtils.addMonths(lastMonth, 1))}
              style={{ width: ARROW_WIDTH, height: 32, padding: 0 }}
            >
              <SvgCheveronRight width={14} height={14} />
            </Button>
          }
          cells={data.map(total => (
            <Text
              key={total.month}
              style={{ fontSize: 12, color: theme.pageTextSubdued }}
            >
              {monthUtils.format(total.month, 'MMM yy', locale)}
            </Text>
          ))}
        />
        {groups.length === 0 ? (
          <Text style={{ color: theme.pageTextSubdued }}>
            <Trans>Nenhum gasto nestes meses.</Trans>
          </Text>
        ) : (
          <>
            {groups.map(group => {
              const isOpen = openGroups.includes(group.id);
              return (
                <View
                  key={group.id}
                  data-testid="category-group-spending"
                  style={{ borderTop: `1px solid ${theme.tableBorder}` }}
                >
                  <Button
                    variant="bare"
                    aria-expanded={isOpen}
                    onPress={() => toggle(group.id)}
                    style={{
                      padding: 0,
                      minHeight: 40,
                      borderRadius: 0,
                      color: theme.pageText,
                      textAlign: 'left',
                    }}
                  >
                    <Row
                      name={
                        <View
                          style={{
                            flexDirection: 'row',
                            alignItems: 'center',
                            gap: 4,
                            fontWeight: 700,
                          }}
                        >
                          <SvgCheveronDown
                            width={10}
                            height={10}
                            style={{
                              flexShrink: 0,
                              transform: isOpen ? undefined : 'rotate(-90deg)',
                            }}
                          />
                          <Text>{group.name}</Text>
                        </View>
                      }
                      cells={toCells(group.values, true)}
                    />
                  </Button>
                  {isOpen &&
                    group.categories.map(category => (
                      <Row
                        key={category.id}
                        name={
                          <Text
                            style={{
                              paddingLeft: 14,
                              color: theme.pageTextSubdued,
                            }}
                          >
                            {category.name}
                          </Text>
                        }
                        cells={toCells(category.values)}
                      />
                    ))}
                </View>
              );
            })}
            <View style={{ borderTop: `2px solid ${theme.tableBorder}` }}>
              <Row
                name={
                  <Text style={{ fontWeight: 700 }}>
                    <Trans>Total</Trans>
                  </Text>
                }
                cells={toCells(sums, true)}
              />
            </View>
          </>
        )}
      </View>
    </View>
  );
}

function Row({
  name,
  cells,
  before,
  after,
}: {
  name: ReactNode;
  cells: ReactNode[];
  before?: ReactNode;
  after?: ReactNode;
}) {
  return (
    <View
      style={{
        width: '100%',
        flexDirection: 'row',
        alignItems: 'center',
        padding: '5px 0',
      }}
    >
      <View style={{ flex: 1, minWidth: 0, overflowWrap: 'anywhere' }}>
        {name}
      </View>
      <View style={{ width: ARROW_WIDTH }}>{before}</View>
      {cells.map((cell, index) => (
        <View
          key={index}
          style={{ width: VALUE_WIDTH, alignItems: 'flex-end' }}
        >
          {cell}
        </View>
      ))}
      <View style={{ width: ARROW_WIDTH }}>{after}</View>
    </View>
  );
}
