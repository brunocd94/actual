import { Trans } from 'react-i18next';

import { theme } from '@myfinances/components/theme';
import { View } from '@myfinances/components/view';

import { useForecast } from '#components/mobile/budget/planning/useForecast';
import { useNavigate } from '#hooks/useNavigate';

import { Amount } from './Amount';
import { HomeCard } from './HomeCard';
import { getFreeToSpend } from './homeInsights';

const rowStyle = {
  flexDirection: 'row',
  justifyContent: 'space-between',
  gap: 8,
  fontSize: 12,
  color: theme.pageTextSubdued,
} as const;

// Today's balance without what is still to leave until the month ends.
export function FreeToSpendView() {
  const navigate = useNavigate();
  const forecast = useForecast(1);
  const summary =
    forecast && getFreeToSpend(forecast.balance, forecast.months[0].items);

  return (
    <HomeCard
      testId="home-free-to-spend"
      title={<Trans>Livre até o fim do mês</Trans>}
      actionLabel={<Trans>Ver previsão</Trans>}
      onAction={() => void navigate('/planning')}
    >
      {!forecast || !summary ? (
        <Trans>Loading...</Trans>
      ) : (
        <>
          <Amount
            value={summary.free}
            style={{
              fontSize: 22,
              fontWeight: 700,
              color:
                summary.free < 0
                  ? theme.reportsNumberNegative
                  : theme.reportsNumberPositive,
            }}
          />
          <View style={rowStyle}>
            <Trans>Cleared balance in accounts</Trans>
            <Amount value={forecast.balance} />
          </View>
          <View style={rowStyle}>
            <Trans>Faturas a pagar</Trans>
            <Amount value={-summary.invoices} />
          </View>
          <View style={rowStyle}>
            <Trans>Outras despesas a vencer</Trans>
            <Amount value={-summary.others} />
          </View>
        </>
      )}
    </HomeCard>
  );
}
