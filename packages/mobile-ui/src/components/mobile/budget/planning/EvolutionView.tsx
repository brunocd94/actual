import { Trans } from 'react-i18next';

import { View } from '@myfinances/components/view';
import * as monthUtils from '@myfinances/core/shared/months';
import { useQuery } from '@tanstack/react-query';

import { budgetBoundsQueries } from '#budget';
import { useCategorySlices } from '#components/mobile/reports/useExpenseByCategory';
import { useSelectedMonth } from '#hooks/useSelectedMonth';

import { EvolutionTable } from './EvolutionTable';
import { planningViewStyle } from './styles';

// Income and spending by category over three months, the current one last,
// with the same figures as the category charts.
export function EvolutionView() {
  const currentMonth = monthUtils.currentMonth();
  const [lastMonth, setLastMonth] = useSelectedMonth();
  const { data: bounds } = useQuery(budgetBoundsQueries.bounds());
  const months = [2, 1, 0].map(offset =>
    monthUtils.subMonths(lastMonth, offset),
  );
  const first = useCategorySlices(months[0]);
  const second = useCategorySlices(months[1]);
  const third = useCategorySlices(months[2]);
  const data = [first, second, third];
  const isLoading = data.some(month => month.isLoading);
  const canGoBack = !bounds || months[0] > bounds.start;
  const columns = {
    months,
    isLoading,
    onPreviousMonth: canGoBack
      ? () => setLastMonth(monthUtils.subMonths(lastMonth, 1))
      : undefined,
    onNextMonth:
      lastMonth < currentMonth
        ? () => setLastMonth(monthUtils.addMonths(lastMonth, 1))
        : undefined,
  };

  return (
    <View style={planningViewStyle} data-testid="planning-evolution">
      <EvolutionTable
        {...columns}
        type="income"
        title={<Trans>Receitas por categoria</Trans>}
        emptyMessage={<Trans>Nenhuma receita nestes meses.</Trans>}
        slices={data.map(month => month.income)}
      />
      <EvolutionTable
        {...columns}
        type="expense"
        title={<Trans>Gastos por categoria</Trans>}
        emptyMessage={<Trans>Nenhum gasto nestes meses.</Trans>}
        slices={data.map(month => month.expense)}
      />
    </View>
  );
}
