import { useState } from 'react';
import { Trans, useTranslation } from 'react-i18next';

import { Button } from '@myfinances/components/button';
import { Text } from '@myfinances/components/text';
import { theme } from '@myfinances/components/theme';
import { View } from '@myfinances/components/view';
import * as monthUtils from '@myfinances/core/shared/months';

import { useLocale } from '#hooks/useLocale';
import { buildForecast, getCashAccountIds } from '#util/planning';

import { Money } from './Money';
import { planningCardStyle, planningViewStyle } from './styles';
import {
  transactionsQuery,
  usePlanningData,
  useTransactionRows,
} from './usePlanningData';

const MONTH_COUNT = 6;

export function ForecastView() {
  const { t } = useTranslation();
  const locale = useLocale();
  const today = monthUtils.currentDay();
  const data = usePlanningData(
    monthUtils.addMonths(monthUtils.getMonth(today), MONTH_COUNT),
  );
  const cashIds = getCashAccountIds(data.accounts, data.cards);
  // The same money as the balance on the home screen: what is cleared up to the
  // end of this month. Everything else is still ahead.
  const monthEnd = monthUtils.lastDayOfMonth(today);
  const past = useTransactionRows(
    `past:${cashIds.join()}`,
    transactionsQuery().filter({
      account: { $oneof: cashIds },
      cleared: true,
      date: { $lte: monthEnd },
    }),
  );
  const future = useTransactionRows(
    `future:${cashIds.join()}`,
    transactionsQuery().filter({
      account: { $oneof: cashIds },
      $or: [{ cleared: false }, { date: { $gt: monthEnd } }],
    }),
  );
  const [openMonth, setOpenMonth] = useState<string | null>(null);

  if (data.isLoading || past.isPending || future.isPending) {
    return (
      <View style={planningViewStyle}>
        <Trans>Loading...</Trans>
      </View>
    );
  }

  const balance = (past.data ?? []).reduce((sum, row) => sum + row.amount, 0);
  const months = buildForecast({
    ...data,
    today,
    monthCount: MONTH_COUNT,
    balance,
    // What is late and still uncleared counts from today.
    futureTransactions: (future.data ?? []).map(transaction =>
      transaction.date < today ? { ...transaction, date: today } : transaction,
    ),
  });

  return (
    <View style={planningViewStyle} data-testid="planning-forecast">
      <View style={planningCardStyle}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <Text>
            <Trans>Saldo atual</Trans>
          </Text>
          <Money value={balance} style={{ fontWeight: 700 }} />
        </View>
        <Text style={{ fontSize: 11, color: theme.pageTextSubdued }}>
          <Trans>
            Considera lançamentos registrados, lançamentos fixos e faturas.
            Gastos do dia a dia não entram.
          </Trans>
        </Text>
      </View>

      {months.map(month => {
        const isOpen = openMonth === month.month;
        const isNegative = month.balance < 0;
        return (
          <View
            key={month.month}
            style={{
              ...planningCardStyle,
              ...(isNegative && {
                border: `1px solid ${theme.reportsNumberNegative}`,
              }),
            }}
          >
            <Button
              variant="bare"
              aria-expanded={isOpen}
              onPress={() => setOpenMonth(isOpen ? null : month.month)}
              style={{ padding: '0 2px' }}
            >
              <View style={{ flex: 1, gap: 6 }}>
                <View
                  style={{
                    flexDirection: 'row',
                    justifyContent: 'space-between',
                    fontWeight: 700,
                    fontSize: 14,
                  }}
                >
                  <Text style={{ textTransform: 'capitalize' }}>
                    {monthUtils.format(month.month, 'MMMM yyyy', locale)}
                  </Text>
                  <Money value={month.balance} isColored={isNegative} />
                </View>
                <View
                  style={{
                    flexDirection: 'row',
                    justifyContent: 'space-between',
                    fontSize: 12,
                    color: theme.pageTextSubdued,
                  }}
                >
                  <View style={{ flexDirection: 'row', gap: 4 }}>
                    <Trans>Entradas</Trans>
                    <Money value={month.inflow} />
                  </View>
                  <View style={{ flexDirection: 'row', gap: 4 }}>
                    <Trans>Saídas</Trans>
                    <Money value={month.outflow} />
                  </View>
                </View>
              </View>
            </Button>

            {isOpen &&
              (month.items.length === 0 ? (
                <Text style={{ color: theme.pageTextSubdued }}>
                  <Trans>Nada previsto neste mês.</Trans>
                </Text>
              ) : (
                month.items.map(item => (
                  <View
                    key={item.id}
                    style={{
                      flexDirection: 'row',
                      gap: 8,
                      paddingTop: 6,
                      borderTop: `1px solid ${theme.settingsCardBorder}`,
                    }}
                  >
                    <Text style={{ color: theme.pageTextSubdued }}>
                      {monthUtils.format(item.date, 'dd/MM', locale)}
                    </Text>
                    <Text style={{ flex: 1, minWidth: 0 }}>
                      {item.kind === 'invoice'
                        ? t('Fatura {{name}}', { name: item.name })
                        : item.name || t('Lançamento')}
                    </Text>
                    <Money value={item.amount} isColored />
                  </View>
                ))
              ))}
          </View>
        );
      })}
    </View>
  );
}
