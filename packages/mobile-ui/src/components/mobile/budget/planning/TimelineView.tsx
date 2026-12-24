import { Trans, useTranslation } from 'react-i18next';

import { Text } from '@actual-app/components/text';
import { theme } from '@actual-app/components/theme';
import { View } from '@actual-app/components/view';
import * as monthUtils from '@actual-app/core/shared/months';

import { useLocale } from '#hooks/useLocale';
import { buildTimeline } from '#util/planning';
import type { TimelineEvent } from '#util/planning';

import { Money } from './Money';
import { planningCardStyle, planningViewStyle } from './styles';
import { useMonthTotals } from './useMonthTotals';
import {
  transactionsQuery,
  usePlanningData,
  useTransactionRows,
} from './usePlanningData';

export function TimelineView({ month }: { month: string }) {
  const { t } = useTranslation();
  const locale = useLocale();
  const today = monthUtils.currentDay();
  const data = usePlanningData(month);
  const posted = useTransactionRows(
    `posted:${month}`,
    transactionsQuery().filter({
      $and: [
        { date: { $gte: monthUtils.firstDayOfMonth(month) } },
        { date: { $lte: monthUtils.lastDayOfMonth(month) } },
      ],
      schedule: { $ne: null },
    }),
  );
  const totals = useMonthTotals([month]);

  if (data.isLoading || posted.isPending || totals.isPending) {
    return (
      <View style={planningViewStyle}>
        <Trans>Loading...</Trans>
      </View>
    );
  }

  const events = buildTimeline({
    ...data,
    month,
    today,
    postedTransactions: posted.data ?? [],
  });
  const total = totals.data?.[0];
  const income = total?.income ?? 0;
  const spent = total?.spent ?? 0;
  const difference = (total?.budgeted ?? 0) - spent;

  function getTitle(event: TimelineEvent) {
    switch (event.kind) {
      case 'closing':
        return t('Fecha {{name}}', { name: event.name });
      case 'due':
        return t('Vence {{name}}', { name: event.name });
      default:
        return t('{{name}} (fixo)', {
          name: event.name || t('Lançamento fixo'),
        });
    }
  }

  function getStatus(event: TimelineEvent) {
    if (event.status === 'overdue') {
      return t('Atrasado');
    }
    if (event.status === 'paid') {
      return t('Paga');
    }
    if (event.kind === 'closing') {
      return event.status === 'posted' ? t('Fechada') : t('Em aberto');
    }
    return event.status === 'posted' ? t('Lançado') : t('Pendente');
  }

  return (
    <View style={planningViewStyle} data-testid="planning-timeline">
      <View style={planningCardStyle}>
        {[
          { label: t('Recebido'), value: income, isColored: false },
          { label: t('Gasto'), value: spent, isColored: false },
          { label: t('Sobra'), value: income - spent, isColored: true },
          {
            label:
              difference < 0
                ? t('Acima do planejado')
                : t('Abaixo do planejado'),
            value: Math.abs(difference),
            isColored: false,
            color: difference < 0 ? theme.reportsNumberNegative : undefined,
          },
        ].map(row => (
          <View
            key={row.label}
            style={{ flexDirection: 'row', justifyContent: 'space-between' }}
          >
            <Text>{row.label}</Text>
            <Money
              value={row.value}
              isColored={row.isColored}
              style={{
                fontWeight: 700,
                ...('color' in row && { color: row.color }),
              }}
            />
          </View>
        ))}
      </View>

      {events.length === 0 ? (
        <Text style={{ color: theme.pageTextSubdued, textAlign: 'center' }}>
          <Trans>Nenhum fechamento ou lançamento fixo neste mês.</Trans>
        </Text>
      ) : (
        <View style={planningCardStyle}>
          {events.map(event => (
            <View
              key={event.id}
              style={{
                flexDirection: 'row',
                gap: 10,
                paddingLeft: 10,
                borderLeft: `3px solid ${
                  event.status === 'overdue'
                    ? theme.reportsNumberNegative
                    : event.status === 'pending'
                      ? theme.pageTextSubdued
                      : theme.reportsNumberPositive
                }`,
              }}
            >
              <Text style={{ width: 48, color: theme.pageTextSubdued }}>
                {monthUtils.format(event.date, 'dd MMM', locale)}
              </Text>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text>{getTitle(event)}</Text>
                <Text style={{ fontSize: 11, color: theme.pageTextSubdued }}>
                  {getStatus(event)}
                </Text>
              </View>
              <Money value={event.amount} isColored={event.amount > 0} />
            </View>
          ))}
        </View>
      )}
    </View>
  );
}
