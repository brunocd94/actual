import { useState } from 'react';
import { Trans, useTranslation } from 'react-i18next';

import { Button } from '@myfinances/components/button';
import { Text } from '@myfinances/components/text';
import { theme } from '@myfinances/components/theme';
import { View } from '@myfinances/components/view';
import * as monthUtils from '@myfinances/core/shared/months';

import { CardMarker } from '#components/mobile/transactions/CardMarker';
import { useMonthProjections } from '#components/reports/useMonthProjections';
import { useLocale } from '#hooks/useLocale';
import { useNavigate } from '#hooks/useNavigate';
import { buildCalendarDays, buildTimeline } from '#util/planning';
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
  const navigate = useNavigate();
  const [openDate, setOpenDate] = useState<string | null>(null);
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
  // Transfers and opening balances are not money earned or spent.
  const movement = useTransactionRows(
    `movement:${month}`,
    transactionsQuery().filter({
      $and: [
        { date: { $gte: monthUtils.firstDayOfMonth(month) } },
        { date: { $lte: monthUtils.lastDayOfMonth(month) } },
      ],
      'account.offbudget': false,
      'payee.transfer_acct': null,
      starting_balance_flag: false,
    }),
  );
  const totals = useMonthTotals([month]);
  const [projection] = useMonthProjections([month]);

  if (
    data.isLoading ||
    posted.isPending ||
    movement.isPending ||
    totals.isPending ||
    !projection
  ) {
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
  // Latest first.
  const days = buildCalendarDays(movement.data ?? [], events).reverse();
  const total = totals.data?.[0];
  const income = total?.income ?? 0;
  const spent = total?.spent ?? 0;
  const expectedIncome = projection.income;
  const expectedSpent = projection.expenses + (total?.unpaid ?? 0);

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
    return event.status === 'posted' ? t('Efetivada') : t('Não efetivada');
  }

  return (
    <View style={planningViewStyle} data-testid="planning-timeline">
      <View style={planningCardStyle}>
        {[
          { label: t('Recebido'), value: income, isColored: false },
          { label: t('Gasto'), value: spent, isColored: false },
          { label: t('Sobra'), value: income - spent, isColored: true },
        ].map(row => (
          <View
            key={row.label}
            style={{ flexDirection: 'row', justifyContent: 'space-between' }}
          >
            <Text>{row.label}</Text>
            <Money
              value={row.value}
              isColored={row.isColored}
              style={{ fontWeight: 700 }}
            />
          </View>
        ))}
        {(expectedIncome > 0 || expectedSpent > 0) && (
          <View
            data-testid="calendar-projection"
            style={{
              marginTop: 4,
              paddingTop: 4,
              borderTop: `1px dashed ${theme.tableBorder}`,
              color: theme.pageTextSubdued,
            }}
          >
            {[
              { label: t('Receitas não efetivadas'), value: expectedIncome },
              { label: t('Despesas não efetivadas'), value: expectedSpent },
            ].map(row => (
              <View
                key={row.label}
                style={{
                  flexDirection: 'row',
                  justifyContent: 'space-between',
                }}
              >
                <Text>{row.label}</Text>
                <Money value={row.value} />
              </View>
            ))}
          </View>
        )}
      </View>

      {days.length === 0 ? (
        <Text style={{ color: theme.pageTextSubdued, textAlign: 'center' }}>
          <Trans>Nenhum movimento neste mês</Trans>
        </Text>
      ) : (
        days.map(day => (
          <View
            key={day.date}
            style={planningCardStyle}
            data-testid="calendar-day"
          >
            <Button
              variant="bare"
              aria-expanded={openDate === day.date}
              isDisabled={day.transactions.length === 0}
              onPress={() =>
                setOpenDate(openDate === day.date ? null : day.date)
              }
              style={{
                justifyContent: 'space-between',
                gap: 8,
                padding: 0,
                color: theme.pageText,
              }}
            >
              <Text style={{ fontWeight: 700 }}>
                {monthUtils.format(day.date, 'EEE, dd MMM', locale)}
              </Text>
              <View style={{ flexDirection: 'row', gap: 10 }}>
                {day.income > 0 && <Money value={day.income} isColored />}
                {day.expenses > 0 && <Money value={-day.expenses} isColored />}
                {day.expectedIncome > 0 && (
                  <Expected value={day.expectedIncome} />
                )}
                {day.expectedExpenses > 0 && (
                  <Expected value={-day.expectedExpenses} />
                )}
              </View>
            </Button>

            {openDate === day.date &&
              day.transactions.map(transaction => (
                <Button
                  key={transaction.id}
                  variant="bare"
                  onPress={() =>
                    void navigate(`/transactions/${transaction.id}`)
                  }
                  style={{
                    justifyContent: 'space-between',
                    gap: 8,
                    padding: '4px 0',
                    color: theme.pageText,
                  }}
                >
                  <View
                    style={{
                      flex: 1,
                      flexDirection: 'row',
                      alignItems: 'center',
                    }}
                  >
                    <CardMarker accountIds={[transaction.account]} />
                    <Text style={{ flex: 1, textAlign: 'left' }}>
                      {transaction.notes ||
                        transaction.payee_name ||
                        t('Transaction')}
                      {transaction.cleared === false &&
                        ` · ${t('Não efetivada')}`}
                    </Text>
                  </View>
                  <Money value={transaction.amount} />
                </Button>
              ))}

            {day.events.map(event => (
              <View
                key={event.id}
                style={{
                  flexDirection: 'row',
                  gap: 10,
                  paddingLeft: 10,
                  // Dotted while the money has not moved.
                  borderLeft: `3px ${
                    event.status === 'overdue'
                      ? `dotted ${theme.reportsNumberNegative}`
                      : event.status === 'pending'
                        ? `dotted ${theme.pageTextSubdued}`
                        : `solid ${theme.reportsNumberPositive}`
                  }`,
                }}
              >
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
        ))
      )}
    </View>
  );
}

// Money of the day still to be confirmed.
function Expected({ value }: { value: number }) {
  return (
    <View
      style={{
        border: `1px dashed ${theme.pageTextSubdued}`,
        borderRadius: 4,
        padding: '0 4px',
        color: theme.pageTextSubdued,
      }}
    >
      <Money value={value} />
    </View>
  );
}
