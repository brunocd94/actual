import { useMemo } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import { useParams } from 'react-router';

import { Button } from '@actual-app/components/button';
import { Text } from '@actual-app/components/text';
import { theme } from '@actual-app/components/theme';
import { View } from '@actual-app/components/view';
import { q } from '@actual-app/core/shared/query';
import { getScheduledAmount } from '@actual-app/core/shared/schedules';
import type { ScheduleEntity } from '@actual-app/core/types/models';

import { FinancialText } from '#components/FinancialText';
import { MobileBackButton } from '#components/mobile/MobileBackButton';
import { MOBILE_NAV_HEIGHT } from '#components/mobile/MobileNavTabs';
import { MobilePageHeader, Page } from '#components/Page';
import { PrivacyFilter } from '#components/PrivacyFilter';
import { useCreditCards } from '#credit-cards';
import { useFormat } from '#hooks/useFormat';
import { useNavigate } from '#hooks/useNavigate';
import { useSchedules } from '#hooks/useSchedules';
import { formatAccountAmount } from '#util/formatAccountAmount';

export function getFixedCardSchedules(
  schedules: readonly ScheduleEntity[],
  cardAccountId: string,
) {
  return schedules
    .filter(
      schedule =>
        !schedule.completed &&
        !schedule.tombstone &&
        schedule._account === cardAccountId,
    )
    .sort((left, right) =>
      (left.next_date ?? '').localeCompare(right.next_date ?? ''),
    );
}

export function FixedCardExpensesPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { cardId } = useParams<{ cardId: string }>();
  const format = useFormat();
  const { data: cards = [] } = useCreditCards();
  const card = cards.find(item => item.id === cardId);
  const schedulesQuery = useMemo(() => q('schedules').select('*'), []);
  const { schedules, statuses, isLoading } = useSchedules({
    query: schedulesQuery,
  });

  const fixedExpenses = getFixedCardSchedules(
    schedules,
    card?.card_account_id ?? '',
  );
  const monthlyTotal = fixedExpenses.reduce(
    (total, schedule) => total + Math.abs(getScheduledAmount(schedule._amount)),
    0,
  );

  return (
    <Page
      header={
        <MobilePageHeader
          title={
            card
              ? t('{{name}} - despesas fixas', { name: card.name })
              : t('Despesas fixas')
          }
          leftContent={<MobileBackButton onPress={() => navigate(-1)} />}
        />
      }
      padding={0}
    >
      <View
        style={{
          flex: 1,
          gap: 12,
          padding: 12,
          paddingBottom: MOBILE_NAV_HEIGHT,
        }}
      >
        <View
          style={{
            alignItems: 'center',
            gap: 4,
            padding: 16,
            borderWidth: 1,
            borderColor: theme.settingsCardBorder,
            borderRadius: 14,
            backgroundColor: theme.settingsCardBackground,
          }}
        >
          <Text style={{ color: theme.pageTextSubdued }}>
            <Trans>Comprometimento mensal estimado</Trans>
          </Text>
          <PrivacyFilter>
            <FinancialText
              style={{
                fontSize: 24,
                fontWeight: 700,
                color: theme.reportsNumberNegative,
              }}
            >
              {formatAccountAmount(monthlyTotal, format)}
            </FinancialText>
          </PrivacyFilter>
        </View>

        {isLoading ? (
          <Text style={{ color: theme.pageTextSubdued }}>
            <Trans>Loading...</Trans>
          </Text>
        ) : fixedExpenses.length === 0 ? (
          <View
            style={{
              alignItems: 'center',
              gap: 12,
              padding: 24,
              borderWidth: 1,
              borderColor: theme.settingsCardBorder,
              borderRadius: 14,
              backgroundColor: theme.settingsCardBackground,
            }}
          >
            <Text style={{ color: theme.pageTextSubdued, textAlign: 'center' }}>
              <Trans>Nenhuma despesa fixa cadastrada para este cartão</Trans>
            </Text>
            <Button
              variant="primary"
              onPress={() => void navigate('/schedules/new')}
              style={{ minHeight: 44 }}
            >
              <Trans>Add schedule</Trans>
            </Button>
          </View>
        ) : (
          fixedExpenses.map(schedule => {
            const amount = Math.abs(getScheduledAmount(schedule._amount));
            const status = statuses.get(schedule.id) ?? 'scheduled';
            return (
              <Button
                key={schedule.id}
                variant="bare"
                onPress={() => void navigate(`/schedules/${schedule.id}`)}
                style={{
                  width: '100%',
                  minHeight: 72,
                  justifyContent: 'space-between',
                  borderWidth: 1,
                  borderColor: theme.settingsCardBorder,
                  borderRadius: 12,
                  backgroundColor: theme.settingsCardBackground,
                  padding: '10px 12px',
                }}
              >
                <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
                  <Text style={{ fontWeight: 700 }}>
                    {schedule.name || t('Despesa fixa')}
                  </Text>
                  <Text style={{ color: theme.pageTextSubdued, fontSize: 12 }}>
                    {schedule.next_date}
                  </Text>
                </View>
                <View style={{ alignItems: 'flex-end', gap: 3 }}>
                  <Text
                    style={{
                      color: theme.reportsNumberNegative,
                      fontWeight: 700,
                    }}
                  >
                    {formatAccountAmount(amount, format)}
                  </Text>
                  <Text style={{ color: theme.pageTextSubdued, fontSize: 11 }}>
                    {status}
                  </Text>
                </View>
              </Button>
            );
          })
        )}
      </View>
    </Page>
  );
}
