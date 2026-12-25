import { Trans } from 'react-i18next';

import { theme } from '@myfinances/components/theme';
import { View } from '@myfinances/components/view';

import { ExpenseBreakdown } from '#components/mobile/reports/ExpenseBreakdown';
import { useExpenseByCategory } from '#components/mobile/reports/useExpenseByCategory';
import { useNavigate } from '#hooks/useNavigate';

import { HomeCard } from './HomeCard';

// Where the money of the month went, by the invoice due date.
export function ExpensesView({ month }: { month: string }) {
  const navigate = useNavigate();
  const { isLoading, slices } = useExpenseByCategory(month, 'due');

  return (
    <HomeCard
      testId="home-expenses"
      title={<Trans>Despesas por categoria</Trans>}
      actionLabel={<Trans>Ver detalhes</Trans>}
      onAction={() => void navigate(`/expense-chart?month=${month}`)}
    >
      {isLoading ? (
        <View style={{ color: theme.pageTextSubdued }}>
          <Trans>Loading...</Trans>
        </View>
      ) : slices.length === 0 ? (
        <View style={{ color: theme.pageTextSubdued }}>
          <Trans>Nenhuma despesa neste mês</Trans>
        </View>
      ) : (
        <ExpenseBreakdown slices={slices} />
      )}
    </HomeCard>
  );
}
