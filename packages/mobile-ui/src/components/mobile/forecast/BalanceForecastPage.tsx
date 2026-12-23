import { useMemo, useState } from 'react';
import { Trans, useTranslation } from 'react-i18next';

import { Button } from '@actual-app/components/button';
import { Text } from '@actual-app/components/text';
import { theme } from '@actual-app/components/theme';
import { View } from '@actual-app/components/view';
import * as monthUtils from '@actual-app/core/shared/months';
import { q } from '@actual-app/core/shared/query';
import { getScheduledAmount } from '@actual-app/core/shared/schedules';

import { FinancialText } from '#components/FinancialText';
import { calculateBalanceForecast } from '#components/mobile/insights/helpers';
import { MobileBackButton } from '#components/mobile/MobileBackButton';
import { MobilePageHeader, Page } from '#components/Page';
import { PrivacyFilter } from '#components/PrivacyFilter';
import { useAccountBalanceSummary } from '#hooks/useAccountBalanceSummary';
import { useFormat } from '#hooks/useFormat';
import { useNavigate } from '#hooks/useNavigate';
import { useSchedules } from '#hooks/useSchedules';
import { formatAccountAmount } from '#util/formatAccountAmount';

export function BalanceForecastPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const format = useFormat();
  const [horizon, setHorizon] = useState(90);
  const { cleared } = useAccountBalanceSummary(monthUtils.currentMonth());
  const schedulesQuery = useMemo(() => q('schedules').select('*'), []);
  const { schedules } = useSchedules({ query: schedulesQuery });
  const scheduledNet = useMemo(
    () =>
      schedules
        .filter(schedule => !schedule.completed)
        .reduce(
          (sum, schedule) => sum + getScheduledAmount(schedule._amount),
          0,
        ),
    [schedules],
  );
  const forecast = calculateBalanceForecast(
    cleared ?? 0,
    scheduledNet,
    horizon,
  );

  return (
    <Page
      header={
        <MobilePageHeader
          title={t('Previsão de saldo')}
          leftContent={<MobileBackButton onPress={() => navigate(-1)} />}
        />
      }
      padding={0}
    >
      <View style={{ flex: 1, gap: 12, padding: 12 }}>
        <View
          style={{
            flexDirection: 'row',
            gap: 6,
            padding: 6,
            borderRadius: 12,
            backgroundColor: theme.settingsCardBackground,
          }}
        >
          {[7, 30, 90].map(days => (
            <Button
              key={days}
              variant={horizon === days ? 'primary' : 'normal'}
              onPress={() => setHorizon(days)}
              style={{ flex: 1, minHeight: 44 }}
            >
              {days} dias
            </Button>
          ))}
        </View>

        {forecast.map(point => (
          <View
            key={point.days}
            style={{
              minHeight: 68,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: 12,
              borderWidth: 1,
              borderColor: theme.settingsCardBorder,
              borderRadius: 12,
              backgroundColor: theme.settingsCardBackground,
            }}
          >
            <Text style={{ fontWeight: 700 }}>
              {point.days === 0 ? <Trans>Hoje</Trans> : <>{point.days} dias</>}
            </Text>
            <PrivacyFilter>
              <FinancialText
                style={{
                  fontSize: 18,
                  fontWeight: 700,
                  color:
                    point.balance >= 0
                      ? theme.reportsNumberPositive
                      : theme.reportsNumberNegative,
                }}
              >
                {formatAccountAmount(point.balance, format)}
              </FinancialText>
            </PrivacyFilter>
          </View>
        ))}

        {forecast.at(-1)?.balance != null && forecast.at(-1)!.balance < 0 && (
          <Text
            style={{
              padding: 12,
              color: theme.error,
              backgroundColor: theme.errorBackground,
              borderRadius: 12,
            }}
          >
            <Trans>
              Atenção: a projeção indica saldo negativo no horizonte
              selecionado.
            </Trans>
          </Text>
        )}
      </View>
    </Page>
  );
}
