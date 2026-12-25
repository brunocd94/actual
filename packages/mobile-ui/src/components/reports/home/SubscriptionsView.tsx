import { useMemo } from 'react';
import { Trans, useTranslation } from 'react-i18next';

import { Button } from '@myfinances/components/button';
import { theme } from '@myfinances/components/theme';
import { View } from '@myfinances/components/view';
import * as monthUtils from '@myfinances/core/shared/months';
import { q } from '@myfinances/core/shared/query';

import {
  transactionsQuery,
  useTransactionRows,
} from '#components/mobile/budget/planning/usePlanningData';
import { useDateFormat } from '#hooks/useDateFormat';
import { useNavigate } from '#hooks/useNavigate';
import { useOpenPending } from '#hooks/useOpenPending';
import { usePayees } from '#hooks/usePayees';
import { useSchedules } from '#hooks/useSchedules';
import {
  getFixedEntryType,
  getFixedSchedules,
  getMonthlyAmount,
} from '#util/fixedEntries';
import { getFixedMonthEntries } from '#util/fixedMonth';
import type { FixedMonthEntry } from '#util/fixedMonth';

import { Amount } from './Amount';
import { HomeCard } from './HomeCard';

// Every fixed entry of the month, with what was already confirmed.
export function SubscriptionsView({ month }: { month: string }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const openPending = useOpenPending();
  const dateFormat = useDateFormat() || 'MM/dd/yyyy';
  const query = useMemo(() => q('schedules').select('*'), []);
  const { schedules, statuses } = useSchedules({ query });
  const { data: payees = [] } = usePayees();
  const monthEnd = monthUtils.lastDayOfMonth(month);
  const posted = useTransactionRows(
    `home-fixed:${month}`,
    transactionsQuery().filter({
      schedule: { $ne: null },
      date: { $lte: monthEnd },
      'account.closed': false,
    }),
  );
  const entries = getFixedMonthEntries({
    month,
    today: monthUtils.currentDay(),
    schedules,
    statuses,
    payees,
    posted: posted.data ?? [],
  });
  const confirmed = entries.filter(entry => entry.status === 'cleared');
  const monthlyExpenses = getFixedSchedules(schedules)
    .filter(schedule => getFixedEntryType(schedule, payees) === 'expense')
    .reduce((sum, schedule) => sum + getMonthlyAmount(schedule), 0);

  const statusLabels = {
    cleared: t('Efetivada'),
    uncleared: t('Não efetivada'),
    projected: t('Não efetivada'),
    late: t('Atrasada'),
  } satisfies Record<FixedMonthEntry['status'], string>;

  return (
    <HomeCard
      testId="home-subscriptions"
      title={<Trans>Assinaturas e fixas</Trans>}
      actionLabel={<Trans>Ver todos</Trans>}
      onAction={() => void navigate('/fixed')}
    >
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Trans>Despesas fixas por mês</Trans>
        <Amount value={monthlyExpenses} style={{ fontWeight: 700 }} />
      </View>
      <View style={{ fontSize: 12, color: theme.pageTextSubdued }}>
        {entries.length === 0
          ? t('Nenhum lançamento fixo neste mês.')
          : t('{{done}} de {{total}} efetivadas neste mês', {
              done: confirmed.length,
              total: entries.length,
            })}
      </View>
      {entries.map(entry => (
        <Button
          key={entry.id}
          variant="bare"
          onPress={() =>
            // What was already confirmed just opens.
            entry.status === 'cleared'
              ? void navigate(`/transactions/${entry.transactionId}`)
              : openPending(entry)
          }
          style={{
            gap: 8,
            padding: '2px 0',
            justifyContent: 'space-between',
            textAlign: 'left',
          }}
        >
          <View style={{ flex: 1, minWidth: 0 }}>
            <View>{entry.name}</View>
            <View
              style={{
                fontSize: 11,
                color:
                  entry.status === 'late'
                    ? theme.errorText
                    : entry.status === 'cleared'
                      ? theme.reportsNumberPositive
                      : theme.pageTextSubdued,
              }}
            >
              {monthUtils.format(entry.date, dateFormat)} ·{' '}
              {statusLabels[entry.status]}
            </View>
          </View>
          <Amount
            value={entry.amount}
            style={{
              fontWeight: 700,
              color:
                entry.type === 'transfer'
                  ? theme.pageText
                  : entry.amount < 0
                    ? theme.reportsNumberNegative
                    : theme.reportsNumberPositive,
            }}
          />
        </Button>
      ))}
    </HomeCard>
  );
}
