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
  // Income, expenses and transfers apart, each with what it adds up to a month.
  const sections = (
    [
      ['income', t('Receitas')],
      ['expense', t('Despesas')],
      ['transfer', t('Transferências')],
    ] as const
  ).flatMap(([type, label]) => {
    const monthly = getFixedSchedules(schedules)
      .filter(schedule => getFixedEntryType(schedule, payees) === type)
      .reduce((sum, schedule) => sum + getMonthlyAmount(schedule), 0);
    const listed = entries.filter(entry => entry.type === type);

    return monthly !== 0 || listed.length > 0
      ? [{ type, label, monthly, listed }]
      : [];
  });

  const statusLabels = {
    cleared: t('Efetivada'),
    uncleared: t('Não efetivada'),
    projected: t('Não efetivada'),
    late: t('Atrasada'),
  } satisfies Record<FixedMonthEntry['status'], string>;

  return (
    <HomeCard
      testId="home-subscriptions"
      title={<Trans>Lançamentos fixos</Trans>}
      actionLabel={<Trans>Ver todos</Trans>}
      onAction={() => void navigate('/fixed')}
    >
      {entries.length === 0 && (
        <View style={{ fontSize: 12, color: theme.pageTextSubdued }}>
          <Trans>Nenhum lançamento fixo neste mês.</Trans>
        </View>
      )}
      {sections.map(section => (
        <View
          key={section.type}
          data-testid={`home-fixed-${section.type}`}
          style={{ gap: 4 }}
        >
          <View
            style={{
              flexDirection: 'row',
              justifyContent: 'space-between',
              gap: 8,
              paddingBottom: 4,
              borderBottom: `1px solid ${theme.settingsCardBorder}`,
              fontWeight: 700,
            }}
          >
            <View
              style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}
            >
              <View>{section.label}</View>
              {section.listed.length > 0 && (
                <View
                  data-testid="home-fixed-done"
                  style={{
                    padding: '2px 8px',
                    borderRadius: 10,
                    border: `1px solid ${theme.pageTextLink}`,
                    color: theme.pageTextLink,
                    fontSize: 11,
                  }}
                >
                  {t('{{done}} de {{total}} efetivados', {
                    done: section.listed.filter(e => e.status === 'cleared')
                      .length,
                    total: section.listed.length,
                  })}
                </View>
              )}
            </View>
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'baseline',
                gap: 4,
              }}
            >
              <Amount value={section.monthly} />
              <View
                style={{
                  fontSize: 11,
                  fontWeight: 400,
                  color: theme.pageTextSubdued,
                }}
              >
                <Trans>por mês</Trans>
              </View>
            </View>
          </View>
          {section.listed.map(entry => (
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
        </View>
      ))}
    </HomeCard>
  );
}
