import { Trans } from 'react-i18next';

import { theme } from '@myfinances/components/theme';
import { View } from '@myfinances/components/view';
import * as monthUtils from '@myfinances/core/shared/months';

import { useHomeTotals } from '#components/reports/useHomeTotals';
import { useNavigate } from '#hooks/useNavigate';

import { Amount } from './Amount';
import { HomeCard } from './HomeCard';

const rowStyle = {
  flexDirection: 'row',
  justifyContent: 'space-between',
  gap: 8,
  fontSize: 12,
  color: theme.pageTextSubdued,
} as const;

// The balance once everything still expected in the month comes in and leaves,
// from the same numbers as the header.
export function FreeToSpendView({ month }: { month: string }) {
  const navigate = useNavigate();
  const { isLoading, balance, projected, income, expenses } =
    useHomeTotals(month);
  const expected = projected ?? 0;
  // What the month's own numbers do not cover.
  const carried =
    expected - ((balance ?? 0) + income.uncleared - expenses.uncleared);

  return (
    <HomeCard
      testId="home-free-to-spend"
      title={<Trans>Previsão de saldo ao final do mês</Trans>}
      actionLabel={<Trans>Ver previsão</Trans>}
      onAction={() => void navigate('/budget?view=forecast')}
    >
      {isLoading ? (
        <Trans>Loading...</Trans>
      ) : (
        <>
          <Amount
            value={expected}
            style={{
              fontSize: 22,
              fontWeight: 700,
              color:
                expected < 0
                  ? theme.reportsNumberNegative
                  : theme.reportsNumberPositive,
            }}
          />
          <View style={rowStyle}>
            <Trans>Cleared balance in accounts</Trans>
            <Amount value={balance ?? 0} />
          </View>
          <View style={rowStyle}>
            <Trans>Receitas não efetivadas</Trans>
            <Amount value={income.uncleared} />
          </View>
          <View style={rowStyle}>
            <Trans>Despesas não efetivadas</Trans>
            <Amount value={-expenses.uncleared} />
          </View>
          {carried !== 0 && (
            <View data-testid="home-forecast-carried" style={rowStyle}>
              {month > monthUtils.currentMonth() ? (
                <Trans>Pendente de meses anteriores</Trans>
              ) : (
                <Trans>Meses anteriores e transferências</Trans>
              )}
              <Amount value={carried} />
            </View>
          )}
        </>
      )}
    </HomeCard>
  );
}
