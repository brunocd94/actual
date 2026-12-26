import type { ReactNode } from 'react';
import { Trans, useTranslation } from 'react-i18next';

import { Button } from '@myfinances/components/button';
import { theme } from '@myfinances/components/theme';
import { View } from '@myfinances/components/view';
import * as monthUtils from '@myfinances/core/shared/months';

import { FinancialText } from '#components/FinancialText';
import { AccountBadge } from '#components/mobile/accounts/AccountBadge';
import { PrivacyFilter } from '#components/PrivacyFilter';
import { useCreditCardInvoices, useCreditCards } from '#credit-cards';
import { useAccountBalances } from '#hooks/useAccountBalances';
import { useAccounts } from '#hooks/useAccounts';
import { useFormat } from '#hooks/useFormat';
import { useLocale } from '#hooks/useLocale';
import { useNavigate } from '#hooks/useNavigate';
import { useSelectedMonth } from '#hooks/useSelectedMonth';
import { useSelector } from '#redux';
import { isShownOnHome } from '#util/accountHome';
import { formatAccountAmount } from '#util/formatAccountAmount';
import { getDueInvoicePath } from '#util/invoicePath';

import { getCurrentDueMonth, getInvoiceColumns } from './homeInvoiceColumns';
import { HomeInvoiceSection } from './HomeInvoiceSection';
import { useHomeTotals } from './useHomeTotals';

export function HomeSummary({ month }: { month: string }) {
  const { t } = useTranslation();
  const [, setSelectedMonth] = useSelectedMonth();
  const format = useFormat();
  const locale = useLocale();
  const navigate = useNavigate();
  const {
    isLoading,
    balance: accountBalance,
    income,
    expenses,
  } = useHomeTotals(month);
  const { data: accounts = [] } = useAccounts();
  const { data: cards = [] } = useCreditCards();
  // Looks ahead far enough to include installments of later months.
  const { data: laterInvoices = [] } = useCreditCardInvoices(
    monthUtils.lastDayOfMonth(monthUtils.addMonths(month, 3)),
  );
  const cardAccountIds = cards
    .map(card => card.card_account_id)
    .filter((id): id is string => id != null);
  const accountIds = accounts
    .filter(account => !cardAccountIds.includes(account.id))
    .map(account => account.id);
  const accountBalances = useAccountBalances(accountIds, month);
  const prefs = useSelector(state => state.prefs.synced);
  const homeAccounts = accounts.filter(
    account =>
      account.closed === 0 &&
      !cardAccountIds.includes(account.id) &&
      isShownOnHome(account, prefs[`account-home-${account.id}`]),
  );
  const invoiceColumns = getInvoiceColumns(
    laterInvoices,
    getCurrentDueMonth(cards, month, monthUtils.currentDay()),
  );
  // One card with something due opens its invoice; more than one, the cards of
  // that month to pick from.
  function openInvoices(dueMonth: string) {
    const due = cards.filter(
      card =>
        !card.tombstone &&
        laterInvoices.some(
          invoice =>
            invoice.card_id === card.id &&
            invoice.due_date.startsWith(dueMonth) &&
            invoice.total_amount > 0,
        ),
    );
    const only = due.length ? due : cards.filter(card => !card.tombstone);
    // The screen opened shows the month of the invoice.
    setSelectedMonth(dueMonth);
    void navigate(
      only.length === 1
        ? getDueInvoicePath(only[0], dueMonth, laterInvoices)
        : `/cards?month=${dueMonth}`,
    );
  }
  const toColumn = (column: { month: string; total: number }) => ({
    total: column.total,
    month: monthUtils.format(column.month, 'MMM/yy', locale),
    onPress: () => openInvoices(column.month),
  });
  return (
    <View
      data-testid="home-summary"
      style={{
        padding: 8,
        margin: '4px 0',
        border: `1px solid ${theme.settingsCardBorder}`,
        borderRadius: 10,
        backgroundColor: theme.settingsCardBackground,
        gap: 4,
      }}
    >
      <View
        data-testid="home-account-balance"
        style={{ alignItems: 'center', textAlign: 'center', gap: 1 }}
      >
        <View style={{ fontSize: 12, color: theme.pageTextSubdued }}>
          <Trans>Cleared balance in accounts</Trans>
        </View>
        {accountBalance == null ? (
          <Trans>Loading...</Trans>
        ) : (
          <PrivacyFilter>
            <FinancialText
              style={{
                fontSize: 22,
                fontWeight: 700,
                overflowWrap: 'anywhere',
              }}
            >
              {formatAccountAmount(accountBalance, format)}
            </FinancialText>
          </PrivacyFilter>
        )}
      </View>
      {isLoading ? (
        <Trans>Loading...</Trans>
      ) : (
        <>
          <View
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
              gap: 0,
              borderTop: `1px solid ${theme.settingsCardBorder}`,
              paddingTop: 4,
            }}
          >
            <SummaryColumn
              label={<Trans>Income</Trans>}
              direction="income"
              cleared={income.cleared}
              uncleared={income.uncleared}
              footer={
                <Button
                  variant="bare"
                  aria-label={t('Ver receitas por categoria')}
                  onPress={() => void navigate('/expense-chart?type=income')}
                  style={{ fontSize: 12, color: theme.pageTextLink }}
                >
                  <Trans>Ver por categoria</Trans>
                </Button>
              }
            />
            <SummaryColumn
              label={<Trans>Expenses</Trans>}
              direction="expense"
              cleared={expenses.cleared}
              uncleared={expenses.uncleared}
              footer={
                <Button
                  variant="bare"
                  onPress={() => void navigate('/expense-chart')}
                  style={{ fontSize: 12, color: theme.pageTextLink }}
                >
                  <Trans>Ver por categoria</Trans>
                </Button>
              }
            />
          </View>
          <HomeInvoiceSection
            past={toColumn(invoiceColumns.past)}
            current={toColumn(invoiceColumns.current)}
            future={toColumn(invoiceColumns.future)}
          />
          {homeAccounts.length > 0 && (
            <View
              data-testid="home-accounts"
              style={{
                gap: 4,
                paddingTop: 6,
                borderTop: `1px solid ${theme.settingsCardBorder}`,
              }}
            >
              {homeAccounts.map(account => (
                <Button
                  key={account.id}
                  variant="bare"
                  onPress={() => void navigate(`/accounts/${account.id}`)}
                  style={{
                    minHeight: 44,
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '4px 10px',
                    borderRadius: 10,
                    backgroundColor: theme.tableRowHeaderBackground,
                    width: '100%',
                    textAlign: 'left',
                  }}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                    <AccountBadge account={account} />
                    <View style={{ fontWeight: 700 }}>{account.name}</View>
                  </View>
                  <PrivacyFilter>
                    <FinancialText
                      style={{
                        color:
                          (accountBalances[account.id] ?? 0) < 0
                            ? theme.reportsNumberNegative
                            : theme.reportsNumberPositive,
                        fontWeight: 700,
                      }}
                    >
                      {formatAccountAmount(
                        accountBalances[account.id] ?? 0,
                        format,
                      )}
                    </FinancialText>
                  </PrivacyFilter>
                </Button>
              ))}
            </View>
          )}
        </>
      )}
    </View>
  );
}

function SummaryColumn({
  label,
  direction,
  cleared,
  uncleared,
  footer,
}: {
  label: ReactNode;
  direction: 'income' | 'expense';
  cleared: number;
  uncleared: number;
  footer?: ReactNode;
}) {
  const format = useFormat();
  const navigate = useNavigate();
  const isIncome = direction === 'income';
  return (
    <View
      data-testid={`home-${direction}`}
      style={{
        gap: 3,
        minWidth: 0,
        padding: '0 4px',
        alignItems: 'center',
        textAlign: 'center',
        ...(!isIncome && {
          borderLeft: `1px solid ${theme.settingsCardBorder}`,
        }),
      }}
    >
      <Button
        variant="bare"
        onPress={() => void navigate(`/accounts/all?type=${direction}`)}
        style={{
          flexDirection: 'column',
          alignItems: 'center',
          gap: 3,
          width: '100%',
          padding: 0,
        }}
      >
        <View
          style={{
            fontSize: 13,
            fontWeight: 700,
            color: isIncome
              ? theme.reportsNumberPositive
              : theme.reportsNumberNegative,
          }}
        >
          {label}
        </View>
        <PrivacyFilter>
          <FinancialText
            style={{ fontSize: 18, fontWeight: 700, overflowWrap: 'anywhere' }}
          >
            {formatAccountAmount(cleared + uncleared, format)}
          </FinancialText>
        </PrivacyFilter>
        <View
          style={{
            width: '100%',
            display: 'grid',
            gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
            gap: 4,
            fontSize: 11,
            color: theme.pageTextSubdued,
          }}
        >
          <View
            style={{
              alignItems: 'center',
              textAlign: 'center',
              gap: 1,
            }}
          >
            <View>
              <Trans>Cleared</Trans>
            </View>
            <PrivacyFilter>
              <FinancialText
                style={{
                  color: theme.pageText,
                  fontWeight: 700,
                  whiteSpace: 'nowrap',
                }}
              >
                {formatAccountAmount(cleared, format)}
              </FinancialText>
            </PrivacyFilter>
          </View>
          <View
            style={{
              alignItems: 'center',
              textAlign: 'center',
              gap: 1,
            }}
          >
            <View>
              <Trans>Uncleared</Trans>
            </View>
            <PrivacyFilter>
              <FinancialText
                style={{
                  color: theme.pageText,
                  fontWeight: 700,
                  whiteSpace: 'nowrap',
                }}
              >
                {formatAccountAmount(uncleared, format)}
              </FinancialText>
            </PrivacyFilter>
          </View>
        </View>
      </Button>
      {footer}
    </View>
  );
}
