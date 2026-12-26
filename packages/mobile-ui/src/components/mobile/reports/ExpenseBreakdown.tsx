import { useState } from 'react';
import { Trans, useTranslation } from 'react-i18next';

import { Text } from '@myfinances/components/text';
import { theme } from '@myfinances/components/theme';

import { FinancialText } from '#components/FinancialText';
import { PrivacyFilter } from '#components/PrivacyFilter';
import { useFormat } from '#hooks/useFormat';
import { formatAccountAmount } from '#util/formatAccountAmount';

import { ExpenseCategoryList } from './ExpenseCategoryList';
import { ExpenseDonut } from './ExpenseDonut';
import { getRingSegments } from './expenseSlices';
import type { ExpenseSlice } from './expenseSlices';

// The ring and the list below it, sharing what is selected.
export function ExpenseBreakdown({
  slices,
  isIncome = false,
}: {
  slices: readonly ExpenseSlice[];
  isIncome?: boolean;
}) {
  const { t } = useTranslation();
  const format = useFormat();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const total = slices.reduce((sum, slice) => sum + slice.amount, 0);
  const segments = getRingSegments(slices, t('Outras'));
  const selected = [...segments, ...slices].find(
    item => item.id === selectedId,
  );
  const toggle = (id: string) =>
    setSelectedId(current => (current === id ? null : id));

  return (
    <>
      <ExpenseDonut
        segments={segments}
        selectedId={selectedId}
        onSelect={toggle}
      >
        <Text style={{ fontSize: 12, color: theme.pageTextSubdued }}>
          {selected ? (
            selected.name
          ) : isIncome ? (
            <Trans>Total em receitas</Trans>
          ) : (
            <Trans>Total em despesas</Trans>
          )}
        </Text>
        <PrivacyFilter>
          <FinancialText
            data-testid={
              selected ? 'expense-chart-selected' : 'expense-chart-total'
            }
            style={{ fontSize: 18, fontWeight: 700 }}
          >
            {formatAccountAmount(selected?.amount ?? total, format)}
          </FinancialText>
        </PrivacyFilter>
      </ExpenseDonut>
      <ExpenseCategoryList
        slices={slices}
        selectedId={selectedId}
        onSelect={toggle}
      />
    </>
  );
}
