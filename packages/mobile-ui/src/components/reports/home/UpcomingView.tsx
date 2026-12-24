import { useMemo } from 'react';
import { Trans } from 'react-i18next';

import { theme } from '@actual-app/components/theme';
import { View } from '@actual-app/components/view';
import * as monthUtils from '@actual-app/core/shared/months';
import { q } from '@actual-app/core/shared/query';
import { getScheduledAmount } from '@actual-app/core/shared/schedules';

import { useDateFormat } from '#hooks/useDateFormat';
import { useNavigate } from '#hooks/useNavigate';
import { useSchedules } from '#hooks/useSchedules';

import { Amount } from './Amount';
import { HomeCard } from './HomeCard';

const DAYS_AHEAD = 30;

// Fixed entries that are late or due in the next days.
export function UpcomingView() {
  const navigate = useNavigate();
  const dateFormat = useDateFormat() || 'MM/dd/yyyy';
  const query = useMemo(() => q('schedules').select('*'), []);
  const { schedules, statuses } = useSchedules({ query });
  const limit = monthUtils.addDays(monthUtils.currentDay(), DAYS_AHEAD);
  const upcoming = schedules
    .filter(
      schedule =>
        !schedule.completed &&
        schedule.next_date != null &&
        schedule.next_date <= limit &&
        statuses.get(schedule.id) !== 'paid',
    )
    .sort((left, right) => left.next_date.localeCompare(right.next_date))
    .slice(0, 5);

  return (
    <HomeCard
      testId="home-upcoming"
      title={<Trans>Próximos vencimentos</Trans>}
      actionLabel={<Trans>Ver todos</Trans>}
      onAction={() => void navigate('/fixed')}
    >
      {upcoming.length === 0 ? (
        <View style={{ fontSize: 12, color: theme.pageTextSubdued }}>
          <Trans>Nada vence nos próximos 30 dias.</Trans>
        </View>
      ) : (
        upcoming.map(schedule => {
          const amount = getScheduledAmount(schedule._amount);
          return (
            <View
              key={schedule.id}
              style={{
                flexDirection: 'row',
                justifyContent: 'space-between',
                gap: 8,
              }}
            >
              <View style={{ flex: 1, minWidth: 0 }}>
                <View style={{ overflowWrap: 'anywhere' }}>
                  {schedule.name}
                </View>
                <View
                  style={{
                    fontSize: 11,
                    color:
                      statuses.get(schedule.id) === 'missed'
                        ? theme.errorText
                        : theme.pageTextSubdued,
                  }}
                >
                  {monthUtils.format(schedule.next_date, dateFormat)}
                </View>
              </View>
              <Amount
                value={amount}
                style={{
                  fontWeight: 700,
                  color:
                    amount < 0
                      ? theme.reportsNumberNegative
                      : theme.reportsNumberPositive,
                }}
              />
            </View>
          );
        })
      )}
    </HomeCard>
  );
}
