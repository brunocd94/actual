import { useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { Trans, useTranslation } from 'react-i18next';

import { Button } from '@actual-app/components/button';
import { Text } from '@actual-app/components/text';
import { theme } from '@actual-app/components/theme';
import { View } from '@actual-app/components/view';
import * as monthUtils from '@actual-app/core/shared/months';
import { q } from '@actual-app/core/shared/query';
import type { TransactionEntity } from '@actual-app/core/types/models';

import { FinancialText } from '#components/FinancialText';
import { MobileBackButton } from '#components/mobile/MobileBackButton';
import { MOBILE_NAV_HEIGHT } from '#components/mobile/MobileNavTabs';
import { MobilePageHeader, Page } from '#components/Page';
import { PrivacyFilter } from '#components/PrivacyFilter';
import { useCreditCardInvoices } from '#credit-cards';
import { useFormat } from '#hooks/useFormat';
import { useLocale } from '#hooks/useLocale';
import { useNavigate } from '#hooks/useNavigate';
import type { UseFormatResult } from '#hooks/useFormat';
import { aqlQuery } from '#queries/aqlQuery';
import { formatAccountAmount } from '#util/formatAccountAmount';

export type CalendarDay = {
  date: string;
  income: number;
  expenses: number;
  invoices: number;
};

export function buildCalendarDays(
  month: string,
  transactions: readonly TransactionEntity[],
  invoiceDueDates: readonly { due_date: string; remaining_amount: number }[],
) {
  const first = monthUtils.firstDayOfMonth(month);
  const last = monthUtils.lastDayOfMonth(month);
  const days = monthUtils.dayRangeInclusive(first, last);
  return days.map(date => {
    const dayTransactions = transactions.filter(
      transaction => transaction.date === date,
    );
    const income = dayTransactions
      .filter(transaction => transaction.amount > 0)
      .reduce((sum, transaction) => sum + transaction.amount, 0);
    const expenses = dayTransactions
      .filter(transaction => transaction.amount < 0)
      .reduce((sum, transaction) => sum + Math.abs(transaction.amount), 0);
    const invoices = invoiceDueDates
      .filter(invoice => invoice.due_date === date)
      .reduce((sum, invoice) => sum + invoice.remaining_amount, 0);
    return { date, income, expenses, invoices };
  });
}

export function FinancialCalendarPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const format = useFormat();
  const locale = useLocale();
  const [month, setMonth] = useState(monthUtils.currentMonth());
  const [transactions, setTransactions] = useState<TransactionEntity[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const { data: invoices = [] } = useCreditCardInvoices(
    monthUtils.lastDayOfMonth(month),
  );

  useEffect(() => {
    let cancelled = false;
    setIsLoading(true);
    const start = monthUtils.firstDayOfMonth(month);
    const end = monthUtils.lastDayOfMonth(month);
    void aqlQuery(
      q('transactions')
        .filter({
          $and: [{ date: { $gte: start } }, { date: { $lte: end } }],
        })
        .select('*'),
    ).then(result => {
      if (!cancelled) {
        setTransactions((result.data as TransactionEntity[]) ?? []);
        setIsLoading(false);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [month]);

  const days = useMemo(
    () =>
      buildCalendarDays(
        month,
        transactions,
        invoices.map(invoice => ({
          due_date: invoice.due_date,
          remaining_amount: invoice.remaining_amount,
        })),
      ),
    [month, transactions, invoices],
  );
  const activeDays = days.filter(
    day => day.income > 0 || day.expenses > 0 || day.invoices > 0,
  );
  const monthLabel = monthUtils.formatMonthYear(month, locale);

  return (
    <Page
      header={
        <MobilePageHeader
          title={t('Calendário financeiro')}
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
          paddingBottom: MOBILE_NAV_HEIGHT,
        }}
      >
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <Button
            variant="bare"
            aria-label={t('Previous month')}
            onPress={() =>
              setMonth(current => monthUtils.subMonths(current, 1))
            }
          >
            ‹
          </Button>
          <Text
            style={{
              fontSize: 17,
              fontWeight: 700,
              textTransform: 'capitalize',
            }}
          >
            {monthLabel}
          </Text>
          <Button
            variant="bare"
            aria-label={t('Next month')}
            onPress={() =>
              setMonth(current => monthUtils.addMonths(current, 1))
            }
          >
            ›
          </Button>
        </View>

        {isLoading ? (
          <Text style={{ color: theme.pageTextSubdued }}>
            <Trans>Loading...</Trans>
          </Text>
        ) : activeDays.length === 0 ? (
          <View
            style={{
              alignItems: 'center',
              padding: 24,
              borderWidth: 1,
              borderColor: theme.settingsCardBorder,
              borderRadius: 14,
              backgroundColor: theme.settingsCardBackground,
            }}
          >
            <Text style={{ color: theme.pageTextSubdued, textAlign: 'center' }}>
              <Trans>Nenhum movimento neste mês</Trans>
            </Text>
          </View>
        ) : (
          activeDays.map(day => (
            <View
              key={day.date}
              style={{
                borderWidth: 1,
                borderColor: theme.settingsCardBorder,
                borderRadius: 12,
                backgroundColor: theme.settingsCardBackground,
                overflow: 'hidden',
              }}
            >
              <View
                style={{
                  padding: '10px 12px',
                  borderBottomWidth: 1,
                  borderBottomColor: theme.settingsCardBorder,
                }}
              >
                <Text style={{ fontWeight: 700 }}>
                  {monthUtils.format(day.date, 'EEEE, dd/MM/yyyy', locale)}
                </Text>
              </View>
              {day.income > 0 && (
                <CalendarAmountRow
                  label={<Trans>Income</Trans>}
                  amount={day.income}
                  tone="positive"
                  format={format}
                />
              )}
              {day.expenses > 0 && (
                <CalendarAmountRow
                  label={<Trans>Expenses</Trans>}
                  amount={day.expenses}
                  tone="negative"
                  format={format}
                />
              )}
              {day.invoices > 0 && (
                <CalendarAmountRow
                  label={<Trans>Credit card invoice</Trans>}
                  amount={day.invoices}
                  tone="negative"
                  format={format}
                />
              )}
            </View>
          ))
        )}
      </View>
    </Page>
  );
}

function CalendarAmountRow({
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
        minHeight: 48,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '8px 12px',
      }}
    >
      <Text style={{ color: theme.pageTextSubdued }}>{label}</Text>
      <PrivacyFilter>
        <FinancialText
          style={{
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
