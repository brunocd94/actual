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
import { getSpendingPace } from './spendingPace';

// This month's spending against last month's, up to the same day.
export function SpendingPaceView() {
  const { t } = useTranslation();
  const locale = useLocale();
  const today = monthUtils.currentDay();
  const month = monthUtils.getMonth(today);
  const previous = monthUtils.subMonths(month, 1);
  const { data: expenses } = useQuery<{ date: string; amount: number }>(
    () =>
      q('transactions')
        .filter({
          $and: [
            { date: { $gte: `${previous}-01` } },
            { date: { $lte: today } },
          ],
          amount: { $lt: 0 },
          'account.offbudget': false,
          'payee.transfer_acct': null,
          ...COUNTED_IN_TOTALS,
        })
        .select(['date', 'amount']),
    [previous, today],
  );
  const pace = getSpendingPace(expenses ?? [], today);
  const rows = [
    { month, amount: pace.current },
    { month: previous, amount: pace.previous },
  ];
  const largest = Math.max(pace.current, pace.previous, 1);
  const difference = pace.current - pace.previous;

  return (
    <HomeCard testId="home-pace" title={<Trans>Ritmo de gastos</Trans>}>
      <View style={{ fontSize: 12, color: theme.pageTextSubdued }}>
        {t('Até o dia {{day}} de cada mês', { day: Number(today.slice(8)) })}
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
              height: 6,
              width: `${(row.amount / largest) * 100}%`,
              borderRadius: 6,
              backgroundColor: index === 0 ? theme.accent : theme.tableBorder,
            }}
          />
        </View>
      ))}
      {pace.previous > 0 && (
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
            ? t('{{percent}}% acima do mês anterior', {
                percent: Math.round((difference / pace.previous) * 100),
              })
            : t('{{percent}}% abaixo do mês anterior', {
                percent: Math.round((-difference / pace.previous) * 100),
              })}
        </View>
      )}
    </HomeCard>
  );
}
