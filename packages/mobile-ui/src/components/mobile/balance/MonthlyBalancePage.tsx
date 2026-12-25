import { useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { Trans, useTranslation } from 'react-i18next';

import { styles } from '@myfinances/components/styles';
import { Text } from '@myfinances/components/text';
import { theme } from '@myfinances/components/theme';
import { View } from '@myfinances/components/view';
import * as monthUtils from '@myfinances/core/shared/months';
import { q } from '@myfinances/core/shared/query';

import { FinancialText } from '#components/FinancialText';
import { useMonthTotals } from '#components/mobile/budget/planning/useMonthTotals';
import { MobileBackButton } from '#components/mobile/MobileBackButton';
import { mobileNavClearance } from '#components/mobile/MobileNavTabs';
import { MobilePageHeader, Page } from '#components/Page';
import { PrivacyFilter } from '#components/PrivacyFilter';
import { HomeMonthPicker } from '#components/reports/HomeMonthPicker';
import { useFormat } from '#hooks/useFormat';
import type { UseFormatResult } from '#hooks/useFormat';
import { useLocalPref } from '#hooks/useLocalPref';
import { useNavigate } from '#hooks/useNavigate';
import { useSheetValue } from '#hooks/useSheetValue';
import { COUNTED_IN_TOTALS } from '#util/countedTransactions';
import { formatAccountAmount } from '#util/formatAccountAmount';

export type MonthlyBalance = {
  income: number;
  expenses: number;
  transfersIn: number;
  transfersOut: number;
  net: number;
};

export function calculateMonthlyBalance(
  income: number,
  expenses: number,
  transfersIn: number,
  transfersOut: number,
): MonthlyBalance {
  return {
    income,
    expenses: Math.abs(expenses),
    transfersIn,
    transfersOut: Math.abs(transfersOut),
    net: income - Math.abs(expenses),
  };
}

function makeMonthQuery(month: string) {
  return q('transactions').filter({
    $and: [
      { date: { $gte: monthUtils.firstDayOfMonth(month) } },
      { date: { $lte: monthUtils.lastDayOfMonth(month) } },
    ],
    'account.offbudget': false,
    ...COUNTED_IN_TOTALS,
  });
}

export function MonthlyBalancePage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const format = useFormat();
  const [balanceMonth, setBalanceMonth] = useLocalPref('ui.balanceMonth');
  const [month, setMonth] = useState(balanceMonth ?? monthUtils.currentMonth());

  const onChangeMonth = (nextMonth: string) => {
    setMonth(nextMonth);
    setBalanceMonth(nextMonth);
  };

  const monthQuery = useMemo(() => makeMonthQuery(month), [month]);
  // Income and expenses follow the same rule as the home screen.
  const previousMonth = monthUtils.subMonths(month, 1);
  const { data: totals = [] } = useMonthTotals([previousMonth, month]);
  const previous = totals.find(item => item.month === previousMonth);
  const current = totals.find(item => item.month === month);
  const income = current?.income;
  const expenses = current?.spent;
  const transfersIn = useSheetValue<
    'balance',
    'balance-query-monthly-transfers-in'
  >({
    name: 'balance-query-monthly-transfers-in',
    query: monthQuery
      .filter({
        amount: { $gt: 0 },
        'payee.transfer_acct': { $ne: null },
      })
      .calculate({ $sum: '$amount' }),
  });
  const transfersOut = useSheetValue<
    'balance',
    'balance-query-monthly-transfers-out'
  >({
    name: 'balance-query-monthly-transfers-out',
    query: monthQuery
      .filter({
        amount: { $lt: 0 },
        'payee.transfer_acct': { $ne: null },
      })
      .calculate({ $sum: '$amount' }),
  });

  const balance = calculateMonthlyBalance(
    income ?? 0,
    expenses ?? 0,
    transfersIn ?? 0,
    transfersOut ?? 0,
  );
  const previousBalance = previous ? previous.income - previous.spent : null;
  const comparison =
    previousBalance == null ? null : balance.net - previousBalance;

  const isLoading =
    income == null ||
    expenses == null ||
    transfersIn == null ||
    transfersOut == null ||
    previousBalance == null;

  return (
    <Page
      header={
        <MobilePageHeader
          title={t('Balanço mensal')}
          leftContent={<MobileBackButton onPress={() => navigate(-1)} />}
        />
      }
      padding={0}
    >
      <View
        style={{
          flex: 1,
          gap: 12,
          padding: 12,
          paddingBottom: mobileNavClearance(),
        }}
      >
        <View
          style={{
            alignItems: 'center',
            borderBottomWidth: 1,
            borderBottomColor: theme.tableBorder,
            paddingBottom: 8,
          }}
        >
          <HomeMonthPicker month={month} onChange={onChangeMonth} />
        </View>

        {isLoading ? (
          <Text style={{ textAlign: 'center', color: theme.pageTextSubdued }}>
            <Trans>Loading...</Trans>
          </Text>
        ) : (
          <>
            <View
              style={{
                alignItems: 'center',
                gap: 4,
                padding: 16,
                borderWidth: 1,
                borderColor: theme.settingsCardBorder,
                borderRadius: 14,
                backgroundColor: theme.settingsCardBackground,
              }}
            >
              <Text style={{ color: theme.pageTextSubdued }}>
                <Trans>Monthly balance</Trans>
              </Text>
              <PrivacyFilter>
                <FinancialText
                  style={{
                    fontSize: 30,
                    fontWeight: 700,
                    color:
                      balance.net >= 0
                        ? theme.reportsNumberPositive
                        : theme.reportsNumberNegative,
                  }}
                >
                  {formatAccountAmount(balance.net, format)}
                </FinancialText>
              </PrivacyFilter>
              {comparison != null && (
                <Text
                  style={{
                    fontSize: 12,
                    color:
                      comparison >= 0
                        ? theme.reportsNumberPositive
                        : theme.reportsNumberNegative,
                  }}
                >
                  {comparison >= 0 ? '+' : ''}
                  {formatAccountAmount(comparison, format)}{' '}
                  <Trans>vs. previous month</Trans>
                </Text>
              )}
            </View>

            <BalanceRow
              label={<Trans>Income</Trans>}
              amount={balance.income}
              tone="positive"
              format={format}
            />
            <BalanceRow
              label={<Trans>Expenses</Trans>}
              amount={balance.expenses}
              tone="negative"
              format={format}
            />
            {!!current?.unpaid && (
              <BalanceRow
                label={<Trans>Faturas a vencer (não efetivadas)</Trans>}
                amount={current.unpaid}
                tone="negative"
                format={format}
              />
            )}
            <BalanceRow
              label={<Trans>Transfers received</Trans>}
              amount={balance.transfersIn}
              tone="positive"
              format={format}
            />
            <BalanceRow
              label={<Trans>Transfers sent</Trans>}
              amount={balance.transfersOut}
              tone="negative"
              format={format}
            />
          </>
        )}
      </View>
    </Page>
  );
}

function BalanceRow({
  label,
  amount,
  tone,
  format,
}: {
  label: ReactNode;
  amount: number;
  tone: 'positive' | 'negative';
  format: UseFormatResult;
}) {
  return (
    <View
      style={{
        minHeight: 64,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 12,
        padding: '10px 12px',
        borderWidth: 1,
        borderColor: theme.settingsCardBorder,
        borderRadius: 12,
        backgroundColor: theme.settingsCardBackground,
      }}
    >
      <Text style={{ fontWeight: 700 }}>{label}</Text>
      <PrivacyFilter>
        <FinancialText
          style={{
            ...styles.tnum,
            fontWeight: 700,
            color:
              tone === 'positive'
                ? theme.reportsNumberPositive
                : theme.reportsNumberNegative,
          }}
        >
          {formatAccountAmount(amount, format)}
        </FinancialText>
      </PrivacyFilter>
    </View>
  );
}
