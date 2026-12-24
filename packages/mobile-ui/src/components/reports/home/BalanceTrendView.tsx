import { Trans } from 'react-i18next';

import { theme } from '@myfinances/components/theme';
import { View } from '@myfinances/components/view';
import * as monthUtils from '@myfinances/core/shared/months';
import { q } from '@myfinances/core/shared/query';
import { useQuery } from '@tanstack/react-query';

import { useCreditCards } from '#credit-cards';
import { useLocale } from '#hooks/useLocale';
import { aqlQuery } from '#queries/aqlQuery';

import { Amount } from './Amount';
import { HomeCard } from './HomeCard';

// The same criteria as the balance at the top of the screen: cleared money in
// every account that is not a card.
async function balanceUntil(month: string, cardAccountIds: string[]) {
  const { data } = await aqlQuery(
    q('transactions')
      .filter({
        date: { $lte: monthUtils.lastDayOfMonth(month) },
        cleared: true,
        ...(cardAccountIds.length && {
          $and: cardAccountIds.map(id => ({ account: { $ne: id } })),
        }),
      })
      .options({ splits: 'none' })
      .calculate({ $sum: '$amount' }),
  );
  return Number(data) || 0;
}

// The money in the accounts at the end of each of the last six months.
export function BalanceTrendView({ month }: { month: string }) {
  const locale = useLocale();
  const months = [5, 4, 3, 2, 1, 0].map(offset =>
    monthUtils.subMonths(month, offset),
  );
  const { data: cards = [], isPending: cardsPending } = useCreditCards();
  const cardAccountIds = cards.flatMap(card =>
    card.card_account_id ? [card.card_account_id] : [],
  );
  const { data: balances = [] } = useQuery({
    queryKey: ['home', 'balance-trend', month, ...cardAccountIds],
    queryFn: () =>
      Promise.all(months.map(item => balanceUntil(item, cardAccountIds))),
    enabled: !cardsPending,
    gcTime: 0,
  });
  const max = Math.max(1, ...balances.map(Math.abs));

  return (
    <HomeCard
      testId="home-balance-trend"
      title={<Trans>Evolução do saldo</Trans>}
    >
      {balances.map((balance, index) => {
        const color =
          balance < 0
            ? theme.reportsNumberNegative
            : theme.reportsNumberPositive;
        return (
          <View
            key={months[index]}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}
          >
            <View style={{ width: 40 }}>
              {monthUtils.format(months[index], 'MMM', locale)}
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <View
                style={{
                  width: `${(Math.abs(balance) / max) * 100}%`,
                  height: 8,
                  borderRadius: 8,
                  backgroundColor: color,
                }}
              />
            </View>
            <Amount value={balance} style={{ fontSize: 12, color }} />
          </View>
        );
      })}
    </HomeCard>
  );
}
