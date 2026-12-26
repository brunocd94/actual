import { Trans, useTranslation } from 'react-i18next';

import { theme } from '@myfinances/components/theme';
import { View } from '@myfinances/components/view';
import * as monthUtils from '@myfinances/core/shared/months';
import { q } from '@myfinances/core/shared/query';

import { useLocale } from '#hooks/useLocale';
import { useQuery } from '#hooks/useQuery';
import { COUNTED_IN_TOTALS } from '#util/countedTransactions';

import { Amount } from './Amount';
import { HomeCard } from './HomeCard';
import { getSpendingPace, PACE_MONTHS } from './spendingPace';

// This month's spending against the two before it, up to the same day.
export function SpendingPaceView() {
  const { t } = useTranslation();
  const locale = useLocale();
  const today = monthUtils.currentDay();
  const first = monthUtils.subMonths(
    monthUtils.getMonth(today),
    PACE_MONTHS - 1,
  );
  const { data: expenses } = useQuery<{ date: string; amount: number }>(
    () =>
      q('transactions')
        .filter({
          $and: [{ date: { $gte: `${first}-01` } }, { date: { $lte: today } }],
          amount: { $lt: 0 },
          'account.offbudget': false,
          'payee.transfer_acct': null,
          ...COUNTED_IN_TOTALS,
        })
        .select(['date', 'amount']),
    [first, today],
  );
  const rows = getSpendingPace(expenses ?? [], today);
  const [current, ...previous] = rows;
  const largest = Math.max(1, ...rows.map(row => row.amount));
  // Months without spending would pull the average down.
  const spent = previous.filter(row => row.amount > 0);
  const average =
    spent.reduce((sum, row) => sum + row.amount, 0) / (spent.length || 1);
  const difference = current.amount - average;

  return (
    <HomeCard testId="home-pace" title={<Trans>Ritmo de gastos</Trans>}>
      <View style={{ fontSize: 12, color: theme.pageTextSubdued }}>
        {t('Gastos até o dia {{day}} de cada mês.', {
          day: Number(today.slice(8)),
        })}
      </View>
      {rows.map((row, index) => (
        <View key={row.month} style={{ gap: 2 }}>
          <View
            style={{ flexDirection: 'row', justifyContent: 'space-between' }}
          >
            <View>{monthUtils.format(row.month, 'MMM/yy', locale)}</View>
            <Amount value={row.amount} style={{ fontWeight: 700 }} />
          </View>
          <View
            aria-hidden="true"
            style={{
              height: 8,
              borderRadius: 8,
              overflow: 'hidden',
              backgroundColor: theme.tableBorder,
            }}
          >
            <View
              style={{
                height: '100%',
                width: `${(row.amount / largest) * 100}%`,
                backgroundColor: theme.reportsNumberNegative,
                // This month stands out from the ones before.
                opacity: index === 0 ? 1 : 0.5,
              }}
            />
          </View>
        </View>
      ))}
      {average > 0 && (
        <View
          style={{
            fontSize: 12,
            fontWeight: 700,
            color:
              difference > 0
                ? theme.reportsNumberNegative
                : theme.reportsNumberPositive,
          }}
        >
          {difference > 0
            ? t('{{percent}}% acima da média dos meses anteriores', {
                percent: Math.round((difference / average) * 100),
              })
            : t('{{percent}}% abaixo da média dos meses anteriores', {
                percent: Math.round((-difference / average) * 100),
              })}
        </View>
      )}
    </HomeCard>
  );
}
