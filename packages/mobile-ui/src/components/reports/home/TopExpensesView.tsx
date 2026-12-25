import { Trans } from 'react-i18next';

import { theme } from '@myfinances/components/theme';
import { View } from '@myfinances/components/view';
import * as monthUtils from '@myfinances/core/shared/months';
import { q } from '@myfinances/core/shared/query';
import { useQuery } from '@tanstack/react-query';

import { CardMarker } from '#components/mobile/transactions/CardMarker';
import { stripInstallmentMetadata } from '#components/mobile/transactions/installments';
import { useDateFormat } from '#hooks/useDateFormat';
import { aqlQuery } from '#queries/aqlQuery';
import { COUNTED_IN_TOTALS } from '#util/countedTransactions';

import { Amount } from './Amount';
import { HomeCard } from './HomeCard';

type Expense = {
  id: string;
  date: string;
  amount: number;
  notes: string | null;
  account: string;
  payee_name: string | null;
};

// The five largest single expenses of the month.
export function TopExpensesView({ month }: { month: string }) {
  const dateFormat = useDateFormat() || 'MM/dd/yyyy';
  const { data: expenses = [] } = useQuery({
    queryKey: ['home', 'top-expenses', month],
    queryFn: async () => {
      const { data } = await aqlQuery(
        q('transactions')
          .filter({
            $and: [
              { date: { $gte: monthUtils.firstDayOfMonth(month) } },
              { date: { $lte: monthUtils.lastDayOfMonth(month) } },
            ],
            amount: { $lt: 0 },
            'account.offbudget': false,
            'payee.transfer_acct': null,
            ...COUNTED_IN_TOTALS,
          })
          .orderBy({ amount: 'asc' })
          .limit(5)
          .select([
            'id',
            'date',
            'amount',
            'notes',
            'account',
            { payee_name: 'payee.name' },
          ]),
      );
      return data as Expense[];
    },
    gcTime: 0,
  });

  return (
    <HomeCard
      testId="home-top-expenses"
      title={<Trans>Maiores despesas do mês</Trans>}
    >
      {expenses.length === 0 ? (
        <View style={{ fontSize: 12, color: theme.pageTextSubdued }}>
          <Trans>Nenhuma despesa neste mês.</Trans>
        </View>
      ) : (
        expenses.map(expense => (
          <View
            key={expense.id}
            style={{
              flexDirection: 'row',
              justifyContent: 'space-between',
              gap: 8,
            }}
          >
            <View style={{ flex: 1, minWidth: 0 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <CardMarker accountIds={[expense.account]} />
                <View style={{ flex: 1, overflowWrap: 'anywhere' }}>
                  {stripInstallmentMetadata(expense.notes ?? '') ||
                    expense.payee_name}
                </View>
              </View>
              <View style={{ fontSize: 11, color: theme.pageTextSubdued }}>
                {monthUtils.format(expense.date, dateFormat)}
              </View>
            </View>
            <Amount
              value={expense.amount}
              style={{ fontWeight: 700, color: theme.reportsNumberNegative }}
            />
          </View>
        ))
      )}
    </HomeCard>
  );
}
