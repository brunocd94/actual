import { useState } from 'react';
import type { ReactNode } from 'react';
import { Trans, useTranslation } from 'react-i18next';

import { Button } from '@myfinances/components/button';
import {
  SvgCheveronDown,
  SvgCheveronLeft,
  SvgCheveronRight,
} from '@myfinances/components/icons/v1';
import { Text } from '@myfinances/components/text';
import { theme } from '@myfinances/components/theme';
import { View } from '@myfinances/components/view';
import * as monthUtils from '@myfinances/core/shared/months';

import type { ExpenseSlice } from '#components/mobile/reports/expenseSlices';
import { useLocale } from '#hooks/useLocale';
import { useNavigate } from '#hooks/useNavigate';

import { ARROW_WIDTH, EvolutionRow } from './EvolutionRow';
import { Money } from './Money';
import { planningCardStyle } from './styles';

// The categories of the months side by side, with the subcategories under each.
export function EvolutionTable({
  type,
  title,
  emptyMessage,
  months,
  slices,
  isLoading,
  onPreviousMonth,
  onNextMonth,
}: {
  type: 'income' | 'expense';
  title: ReactNode;
  emptyMessage: ReactNode;
  months: string[];
  // The slices of each month, in the same order as the months.
  slices: ExpenseSlice[][];
  isLoading: boolean;
  onPreviousMonth?: () => void;
  onNextMonth?: () => void;
}) {
  const { t } = useTranslation();
  const locale = useLocale();
  const navigate = useNavigate();
  const [openGroups, setOpenGroups] = useState<string[]>([]);
  const byName = (left: { name: string }, right: { name: string }) =>
    left.name.localeCompare(right.name, locale.code);

  const names = new Map(slices.flat().map(slice => [slice.id, slice.name]));
  const groups = [...names]
    .map(([id, name]) => {
      const found = slices.map(month => month.find(slice => slice.id === id));
      const children = new Map(
        found
          .flatMap(slice => slice?.children ?? [])
          .map(child => [child.id, child.name]),
      );
      const categories = [...children]
        .map(([childId, childName]) => ({
          id: childId,
          name: childName,
          values: found.map(
            slice =>
              slice?.children.find(child => child.id === childId)?.amount ?? 0,
          ),
        }))
        .sort(byName);
      return {
        id,
        name,
        // A category on its own has nothing to open.
        categories: categories.every(row => row.id === id) ? [] : categories,
        values: found.map(slice => slice?.amount ?? 0),
      };
    })
    .sort(byName);
  const sums = months.map((_, index) =>
    groups.reduce((sum, group) => sum + group.values[index], 0),
  );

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
        key={months[index]}
        value={value}
        isRounded
        style={{ fontSize: 12, fontWeight: isStrong ? 700 : 400 }}
      />
    ));
  }

  return (
    <View
      style={{ ...planningCardStyle, gap: 0 }}
      data-testid={`evolution-${type}`}
    >
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
          marginBottom: 6,
        }}
      >
        <Text style={{ fontWeight: 700 }}>{title}</Text>
        <Button
          variant="bare"
          onPress={() => void navigate(`/expense-chart?type=${type}`)}
          style={{ fontSize: 12, color: theme.pageTextLink }}
        >
          <Trans>Ver gráfico</Trans>
        </Button>
      </View>
      <EvolutionRow
        name=""
        before={
          <Button
            variant="bare"
            aria-label={t('Mês anterior')}
            isDisabled={!onPreviousMonth}
            onPress={() => onPreviousMonth?.()}
            style={{ width: ARROW_WIDTH, height: 32, padding: 0 }}
          >
            <SvgCheveronLeft width={14} height={14} />
          </Button>
        }
        after={
          <Button
            variant="bare"
            aria-label={t('Próximo mês')}
            isDisabled={!onNextMonth}
            onPress={() => onNextMonth?.()}
            style={{ width: ARROW_WIDTH, height: 32, padding: 0 }}
          >
            <SvgCheveronRight width={14} height={14} />
          </Button>
        }
        cells={months.map(month => (
          <Text
            key={month}
            style={{ fontSize: 12, color: theme.pageTextSubdued }}
          >
            {monthUtils.format(month, 'MMM yy', locale)}
          </Text>
        ))}
      />
      {isLoading ? (
        <Text style={{ color: theme.pageTextSubdued }}>
          <Trans>Loading...</Trans>
        </Text>
      ) : groups.length === 0 ? (
        <Text style={{ color: theme.pageTextSubdued }}>{emptyMessage}</Text>
      ) : (
        <>
          {groups.map(group => {
            const isOpen = openGroups.includes(group.id);
            const canOpen = group.categories.length > 0;
            return (
              <View
                key={group.id}
                data-testid="category-group-spending"
                style={{ borderTop: `1px solid ${theme.tableBorder}` }}
              >
                <Button
                  variant="bare"
                  aria-expanded={canOpen ? isOpen : undefined}
                  onPress={() => toggle(group.id)}
                  style={{
                    padding: 0,
                    minHeight: 40,
                    borderRadius: 0,
                    color: theme.pageText,
                    textAlign: 'left',
                  }}
                >
                  <EvolutionRow
                    name={
                      <View
                        style={{
                          flexDirection: 'row',
                          alignItems: 'center',
                          gap: 4,
                          fontWeight: 700,
                        }}
                      >
                        {canOpen && (
                          <SvgCheveronDown
                            width={10}
                            height={10}
                            style={{
                              flexShrink: 0,
                              transform: isOpen ? undefined : 'rotate(-90deg)',
                            }}
                          />
                        )}
                        <Text>{group.name}</Text>
                      </View>
                    }
                    cells={toCells(group.values, true)}
                  />
                </Button>
                {isOpen &&
                  group.categories.map(category => (
                    <EvolutionRow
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
            <EvolutionRow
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
  );
}
