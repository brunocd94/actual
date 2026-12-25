import { useMemo } from 'react';
import { Trans } from 'react-i18next';

import { Button } from '@myfinances/components/button';
import { theme } from '@myfinances/components/theme';
import { View } from '@myfinances/components/view';
import * as monthUtils from '@myfinances/core/shared/months';
import { q } from '@myfinances/core/shared/query';
import { getScheduledAmount } from '@myfinances/core/shared/schedules';

import { useDateFormat } from '#hooks/useDateFormat';
import { useNavigate } from '#hooks/useNavigate';
import { usePayees } from '#hooks/usePayees';
import { useQuery } from '#hooks/useQuery';
import { useSchedules } from '#hooks/useSchedules';
import {
  getFixedEntryType,
  getFixedSchedules,
  getMonthlyAmount,
} from '#util/fixedEntries';

import { Amount } from './Amount';
import { HomeCard } from './HomeCard';

type Charge = {
  id: string;
  date: string;
  amount: number;
  payee_name: string | null;
};

// The fixed expenses of a month and the ones still waiting to be confirmed.
export function SubscriptionsView() {
  const navigate = useNavigate();
  const dateFormat = useDateFormat() || 'MM/dd/yyyy';
  const query = useMemo(() => q('schedules').select('*'), []);
  const { schedules, statuses } = useSchedules({ query });
  const { data: payees = [] } = usePayees();
  const monthEnd = monthUtils.lastDayOfMonth(monthUtils.currentDay());
  const { data: charges } = useQuery<Charge>(
    () =>
      q('transactions')
        .filter({
          cleared: false,
          schedule: { $ne: null },
          date: { $lte: monthEnd },
          amount: { $lt: 0 },
          'account.closed': false,
          'payee.transfer_acct': null,
        })
        .select(['id', 'date', 'amount', { payee_name: 'payee.name' }]),
    [monthEnd],
  );
  const fixed = getFixedSchedules(schedules).filter(
    schedule => getFixedEntryType(schedule, payees) === 'expense',
  );
  // What was not posted yet, followed by what was posted but not confirmed.
  const pending = [
    ...fixed
      .filter(
        schedule =>
          schedule.next_date != null &&
          schedule.next_date <= monthEnd &&
          statuses.get(schedule.id) !== 'paid',
      )
      .map(schedule => ({
        id: schedule.id,
        date: schedule.next_date,
        name: schedule.name ?? '',
        amount: getScheduledAmount(schedule._amount),
        path: `/fixed/${schedule.id}`,
      })),
    ...(charges ?? []).map(charge => ({
      id: charge.id,
      date: charge.date,
      name: charge.payee_name ?? '',
      amount: charge.amount,
      path: `/transactions/${charge.id}`,
    })),
  ].sort((left, right) => left.date.localeCompare(right.date));

  return (
    <HomeCard
      testId="home-subscriptions"
      title={<Trans>Assinaturas e fixas</Trans>}
      actionLabel={<Trans>Ver todos</Trans>}
      onAction={() => void navigate('/fixed')}
    >
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Trans>Total por mês</Trans>
        <Amount
          value={fixed.reduce(
            (sum, schedule) => sum + getMonthlyAmount(schedule),
            0,
          )}
          style={{ fontWeight: 700 }}
        />
      </View>
      <View style={{ fontSize: 12, color: theme.pageTextSubdued }}>
        {pending.length === 0 ? (
          <Trans>Nada falta confirmar neste mês.</Trans>
        ) : (
          <Trans>Falta confirmar neste mês:</Trans>
        )}
      </View>
      {pending.map(item => (
        <Button
          key={item.id}
          variant="bare"
          onPress={() => void navigate(item.path)}
          style={{
            gap: 8,
            padding: '2px 0',
            justifyContent: 'space-between',
            textAlign: 'left',
          }}
        >
          <View style={{ flex: 1, minWidth: 0 }}>
            <View>{item.name}</View>
            <View style={{ fontSize: 11, color: theme.pageTextSubdued }}>
              {monthUtils.format(item.date, dateFormat)}
            </View>
          </View>
          <Amount
            value={item.amount}
            style={{ fontWeight: 700, color: theme.reportsNumberNegative }}
          />
        </Button>
      ))}
    </HomeCard>
  );
}
