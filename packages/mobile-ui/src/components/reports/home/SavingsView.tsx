import { Trans } from 'react-i18next';

import { theme } from '@myfinances/components/theme';
import { View } from '@myfinances/components/view';
import * as monthUtils from '@myfinances/core/shared/months';

import { useMonthTotals } from '#components/mobile/budget/planning/useMonthTotals';
import { useLocale } from '#hooks/useLocale';
import { useNavigate } from '#hooks/useNavigate';

import { Amount } from './Amount';
import { HomeCard } from './HomeCard';

// What was left of the income in each of the last six months.
export function SavingsView({ month }: { month: string }) {
  const locale = useLocale();
  const navigate = useNavigate();
  const months = [5, 4, 3, 2, 1, 0].map(offset =>
    monthUtils.subMonths(month, offset),
  );
  const { data: totals = [] } = useMonthTotals(months);

  return (
    <HomeCard
      testId="home-savings"
      title={<Trans>Sobra por mês</Trans>}
      actionLabel={<Trans>Ver balanço</Trans>}
      onAction={() => void navigate('/monthly-balance')}
    >
      {totals.map(total => {
        const saved = total.income - total.spent;
        return (
          <View
            key={total.month}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}
          >
            <View style={{ width: 40 }}>
              {monthUtils.format(total.month, 'MMM', locale)}
            </View>
            <View
              style={{
                flex: 1,
                fontSize: 11,
                color: theme.pageTextSubdued,
              }}
            >
              {total.income > 0 &&
                `${Math.round((saved / total.income) * 100)}%`}
            </View>
            <Amount
              value={saved}
              style={{
                fontWeight: 700,
                color:
                  saved < 0
                    ? theme.reportsNumberNegative
                    : theme.reportsNumberPositive,
              }}
            />
          </View>
        );
      })}
    </HomeCard>
  );
}
