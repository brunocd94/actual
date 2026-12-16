import type { ReactNode } from 'react';
import { Trans } from 'react-i18next';

import { Button } from '@actual-app/components/button';
import { theme } from '@actual-app/components/theme';
import { View } from '@actual-app/components/view';
import * as monthUtils from '@actual-app/core/shared/months';
import { q } from '@actual-app/core/shared/query';

import { FinancialText } from '#components/FinancialText';
import { PrivacyFilter } from '#components/PrivacyFilter';
import { useCreditCardInvoices, useCreditCards } from '#credit-cards';
import { useAccountBalances } from '#hooks/useAccountBalances';
import { useAccountBalanceSummary } from '#hooks/useAccountBalanceSummary';
import { useAccounts } from '#hooks/useAccounts';
import { useFormat } from '#hooks/useFormat';
import { useLocale } from '#hooks/useLocale';
import { useNavigate } from '#hooks/useNavigate';
import { useSheetValue } from '#hooks/useSheetValue';
import { formatAccountAmount } from '#util/formatAccountAmount';

const ACCOUNT_COLORS = [
  '#26a69a',
  '#8859ce',
  '#2196f3',
  '#66bb6a',
  '#febb05',
  '#ef5350',
];

function getAccountDotColor(name: string) {
  let hash = 0;
  for (let index = 0; index < name.length; index++) {
    hash = (hash * 31 + name.charCodeAt(index)) >>> 0;
  }
  return ACCOUNT_COLORS[hash % ACCOUNT_COLORS.length];
}

export function getNextPendingInvoice(
  month: string,
  invoices: Array<{
    card_id: string;
    due_date: string;
    remaining_amount: number;
  }>,
) {
  const start = monthUtils.firstDayOfMonth(month);
  const end = monthUtils.lastDayOfMonth(month);

  return (
    invoices
      .filter(
        invoice =>
          invoice.remaining_amount > 0 &&
          invoice.due_date >= start &&
          invoice.due_date <= end,
      )
      .sort((left, right) => left.due_date.localeCompare(right.due_date))[0] ??
    null
  );
}

export function getOpenAndPastInvoices<
  TCard extends { id: string },
  TInvoice extends {
    card_id: string;
    due_date: string;
    remaining_amount: number;
    total_amount?: number;
    period_start?: string;
    closing_date?: string;
  },
>(cards: TCard[], invoices: TInvoice[], month?: string) {
  const openByCard = cards.flatMap(card => {
    const cardInvoices = invoices.filter(
      invoice => invoice.card_id === card.id && invoice.remaining_amount > 0,
    );
    const selectedMonthEnd = month ? monthUtils.lastDayOfMonth(month) : null;
    const open =
      (selectedMonthEnd
        ? cardInvoices
            .filter(invoice => invoice.due_date <= selectedMonthEnd)
            .sort((left, right) =>
              right.due_date.localeCompare(left.due_date),
            )[0]
        : null) ??
      cardInvoices.sort((left, right) =>
        left.due_date.localeCompare(right.due_date),
      )[0];

    return open ? [{ card, invoice: open }] : [];
  });

  const pastByCard = cards.flatMap(card => {
    const openInvoice = openByCard.find(
      item => item.card.id === card.id,
    )?.invoice;
    if (openInvoice) {
      const past = invoices
        .filter(
          invoice =>
            invoice.card_id === card.id &&
            invoice.remaining_amount === 0 &&
            invoice.due_date < openInvoice.due_date,
        )
        .sort((left, right) => right.due_date.localeCompare(left.due_date))[0];
      return past && (past.total_amount ?? past.remaining_amount) > 0
        ? [{ card, invoice: past }]
        : [];
    }
    const past = invoices
      .filter(
        invoice =>
          invoice.card_id === card.id && invoice.remaining_amount === 0,
      )
      .sort((left, right) => right.due_date.localeCompare(left.due_date))[0];
    return past && (past.total_amount ?? past.remaining_amount) > 0
      ? [{ card, invoice: past }]
      : [];
  });

  return { openByCard, pastByCard };
}

export function HomeSummary({ month }: { month: string }) {
  const format = useFormat();
  const locale = useLocale();
  const navigate = useNavigate();
  const { cleared: accountBalance } = useAccountBalanceSummary(month);
  const { data: accounts = [], isPending: accountsPending } = useAccounts();
  const { data: cards = [], isPending: cardsPending } = useCreditCards();
  const endOfMonth = monthUtils.lastDayOfMonth(month);
  const { data: invoices = [], isPending: invoicesPending } =
    useCreditCardInvoices(endOfMonth);
  const cardAccountIds = cards
    .map(card => card.card_account_id)
    .filter((id): id is string => id != null);
  const accountIds = accounts
    .filter(account => !cardAccountIds.includes(account.id))
    .map(account => account.id);
  const accountBalances = useAccountBalances(accountIds, month);
  const query = q('transactions').filter({
    $and: [
      { date: { $gte: monthUtils.firstDayOfMonth(month) } },
      { date: { $lte: endOfMonth } },
    ],
    account: { $oneof: accountIds },
    'account.offbudget': false,
    'payee.transfer_acct': null,
  });
  const paymentQuery = q('transactions')
    .filter({
      $and: [
        { date: { $gte: monthUtils.firstDayOfMonth(month) } },
        { date: { $lte: endOfMonth } },
      ],
      account: { $oneof: accountIds },
      'account.offbudget': false,
      'payee.transfer_acct': { $oneof: cardAccountIds },
      amount: { $lt: 0 },
    })
    .options({ splits: 'none' });

  const incomeCleared = useSheetValue<
    'balance',
    'selected-balance-home-income-cleared'
  >({
    name: 'selected-balance-home-income-cleared',
    query: query
      .filter({ cleared: true, amount: { $gt: 0 } })
      .calculate({ $sum: '$amount' }),
  });
  const incomeUncleared = useSheetValue<
    'balance',
    'selected-balance-home-income-uncleared'
  >({
    name: 'selected-balance-home-income-uncleared',
    query: query
      .filter({ cleared: false, amount: { $gt: 0 } })
      .calculate({ $sum: '$amount' }),
  });
  const expenseCleared = useSheetValue<
    'balance',
    'selected-balance-home-expense-cleared'
  >({
    name: 'selected-balance-home-expense-cleared',
    query: query
      .filter({ cleared: true, amount: { $lt: 0 } })
      .calculate({ $sum: '$amount' }),
  });
  const expenseUncleared = useSheetValue<
    'balance',
    'selected-balance-home-expense-uncleared'
  >({
    name: 'selected-balance-home-expense-uncleared',
    query: query
      .filter({ cleared: false, amount: { $lt: 0 } })
      .calculate({ $sum: '$amount' }),
  });
  const paymentsCleared = useSheetValue<
    'balance',
    'selected-balance-home-card-payments-cleared'
  >({
    name: 'selected-balance-home-card-payments-cleared',
    query: paymentQuery
      .filter({ cleared: true })
      .calculate({ $sum: '$amount' }),
  });
  const paymentsUncleared = useSheetValue<
    'balance',
    'selected-balance-home-card-payments-uncleared'
  >({
    name: 'selected-balance-home-card-payments-uncleared',
    query: paymentQuery
      .filter({ cleared: false })
      .calculate({ $sum: '$amount' }),
  });
  const pendingInvoices = invoices.reduce((sum, invoice) => {
    const card = cards.find(item => item.id === invoice.card_id);
    const account = accounts.find(item => item.id === card?.account_id);
    return invoice.due_date <= endOfMonth && account && !account.offbudget
      ? sum + invoice.remaining_amount
      : sum;
  }, 0);
  const { openByCard, pastByCard } = getOpenAndPastInvoices(
    cards,
    invoices,
    month,
  );
  const currentInvoiceItems = openByCard.filter(
    item => item.invoice.remaining_amount > 0,
  );
  const pastInvoiceItems = pastByCard.filter(
    item => (item.invoice.total_amount ?? item.invoice.remaining_amount) > 0,
  );
  const currentInvoiceTotal = currentInvoiceItems.reduce(
    (sum, item) => sum + (item.invoice?.remaining_amount ?? 0),
    0,
  );
  const pastInvoiceTotal = pastInvoiceItems.reduce(
    (sum, item) =>
      sum + (item.invoice?.total_amount ?? item.invoice?.remaining_amount ?? 0),
    0,
  );
  const isLoading =
    [
      incomeCleared,
      incomeUncleared,
      expenseCleared,
      expenseUncleared,
      paymentsCleared,
      paymentsUncleared,
    ].some(value => value == null) ||
    accountsPending ||
    cardsPending ||
    invoicesPending;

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
            data-testid="home-financial-tools"
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
              gap: 8,
              paddingTop: 4,
              borderTop: `1px solid ${theme.settingsCardBorder}`,
            }}
          >
            <Button
              variant="normal"
              onPress={() => void navigate('/balance-forecast')}
              style={{
                minHeight: 34,
                height: 34,
                justifyContent: 'center',
                border: `1px solid ${theme.settingsCardBorder}`,
              }}
            >
              <Trans>Previsão</Trans>
            </Button>
            <Button
              variant="normal"
              onPress={() => void navigate('/diagnostics')}
              style={{
                minHeight: 34,
                height: 34,
                justifyContent: 'center',
                border: `1px solid ${theme.settingsCardBorder}`,
              }}
            >
              <Trans>Diagnósticos</Trans>
            </Button>
            <Button
              variant="normal"
              onPress={() => void navigate('/search')}
              style={{
                minHeight: 34,
                height: 34,
                justifyContent: 'center',
                border: `1px solid ${theme.settingsCardBorder}`,
              }}
            >
              <Trans>Pesquisar</Trans>
            </Button>
            <Button
              variant="normal"
              onPress={() => void navigate('/monthly-comparison')}
              style={{
                minHeight: 34,
                height: 34,
                justifyContent: 'center',
                border: `1px solid ${theme.settingsCardBorder}`,
              }}
            >
              <Trans>Comparação</Trans>
            </Button>
          </View>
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
              cleared={incomeCleared ?? 0}
              uncleared={incomeUncleared ?? 0}
            />
            <SummaryColumn
              label={<Trans>Expenses</Trans>}
              direction="expense"
              cleared={Math.abs((expenseCleared ?? 0) + (paymentsCleared ?? 0))}
              uncleared={
                Math.abs((expenseUncleared ?? 0) + (paymentsUncleared ?? 0)) +
                pendingInvoices
              }
            />
          </View>
          <View
            data-testid="home-invoices"
            style={{
              gap: 4,
              paddingTop: 6,
              borderTop: `1px solid ${theme.settingsCardBorder}`,
            }}
          >
            <View
              data-testid="home-current-invoice"
              style={{
                flexDirection: 'row',
                alignItems: 'flex-start',
                justifyContent: 'space-between',
                gap: 8,
              }}
            >
              <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                <View style={{ fontSize: 13, fontWeight: 700 }}>
                  <Trans>Fatura atual</Trans>
                </View>
                {currentInvoiceItems.map(({ card, invoice }) => (
                  <Button
                    key={card.id}
                    variant="bare"
                    onPress={() => {
                      if (
                        !card.card_account_id ||
                        !invoice.period_start ||
                        !invoice.closing_date
                      ) {
                        return;
                      }
                      const params = new URLSearchParams({
                        invoiceStart: invoice.period_start,
                        invoiceEnd: invoice.closing_date,
                        invoiceDue: invoice.due_date,
                      });
                      void navigate(
                        `/accounts/${card.card_account_id}?${params.toString()}`,
                      );
                    }}
                    style={{
                      flexDirection: 'row',
                      justifyContent: 'space-between',
                      gap: 8,
                      fontSize: 11,
                      color: theme.pageTextSubdued,
                      width: '100%',
                      minHeight: 22,
                      padding: '2px 0',
                      borderRadius: 6,
                    }}
                  >
                    <View style={{ minWidth: 0, overflowWrap: 'anywhere' }}>
                      {card.name} venc{' '}
                      {monthUtils.format(invoice.due_date, 'dd/MMM', locale)}
                    </View>
                    <PrivacyFilter>
                      <FinancialText
                        style={{
                          color: theme.pageText,
                          fontWeight: 600,
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {formatAccountAmount(invoice.remaining_amount, format)}
                      </FinancialText>
                    </PrivacyFilter>
                  </Button>
                ))}
              </View>
              <PrivacyFilter>
                <FinancialText
                  style={{
                    fontSize: 16,
                    fontWeight: 800,
                    color: theme.reportsNumberNegative,
                    whiteSpace: 'nowrap',
                  }}
                >
                  {formatAccountAmount(currentInvoiceTotal, format)}
                </FinancialText>
              </PrivacyFilter>
            </View>
            <View
              data-testid="home-past-invoice"
              style={{
                flexDirection: 'row',
                alignItems: 'flex-start',
                justifyContent: 'space-between',
                gap: 8,
                borderTop: `1px solid ${theme.settingsCardBorder}`,
                paddingTop: 4,
              }}
            >
              <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                <View style={{ fontSize: 13, fontWeight: 700 }}>
                  <Trans>Fatura passada</Trans>
                </View>
                {pastInvoiceItems.map(({ card, invoice }) => (
                  <Button
                    key={card.id}
                    variant="bare"
                    onPress={() => {
                      if (
                        !card.card_account_id ||
                        !invoice.period_start ||
                        !invoice.closing_date
                      ) {
                        return;
                      }
                      const params = new URLSearchParams({
                        invoiceStart: invoice.period_start,
                        invoiceEnd: invoice.closing_date,
                        invoiceDue: invoice.due_date,
                      });
                      void navigate(
                        `/accounts/${card.card_account_id}?${params.toString()}`,
                      );
                    }}
                    style={{
                      flexDirection: 'row',
                      justifyContent: 'space-between',
                      gap: 8,
                      fontSize: 11,
                      color: theme.pageTextSubdued,
                      width: '100%',
                      minHeight: 22,
                      padding: '2px 0',
                      borderRadius: 6,
                    }}
                  >
                    <View style={{ minWidth: 0, overflowWrap: 'anywhere' }}>
                      {card.name} venc{' '}
                      {monthUtils.format(invoice.due_date, 'dd/MMM', locale)}
                    </View>
                    <PrivacyFilter>
                      <FinancialText
                        style={{
                          color: theme.pageText,
                          fontWeight: 600,
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {formatAccountAmount(
                          invoice.total_amount ?? invoice.remaining_amount,
                          format,
                        )}
                      </FinancialText>
                    </PrivacyFilter>
                  </Button>
                ))}
              </View>
              <PrivacyFilter>
                <FinancialText
                  style={{
                    fontSize: 16,
                    fontWeight: 800,
                    color: theme.reportsNumberNegative,
                    whiteSpace: 'nowrap',
                  }}
                >
                  {formatAccountAmount(pastInvoiceTotal, format)}
                </FinancialText>
              </PrivacyFilter>
            </View>
          </View>
          {accounts.length > 0 && (
            <View
              data-testid="home-accounts"
              style={{
                gap: 4,
                paddingTop: 6,
                borderTop: `1px solid ${theme.settingsCardBorder}`,
              }}
            >
              {accounts
                .filter(account => !cardAccountIds.includes(account.id))
                .slice(0, 6)
                .map(account => (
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
                    <View
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 8,
                      }}
                    >
                      <View
                        style={{
                          width: 16,
                          height: 16,
                          borderRadius: 16,
                          backgroundColor: getAccountDotColor(account.name),
                          flexShrink: 0,
                        }}
                      />
                      <View style={{ fontWeight: 700 }}>{account.name}</View>
                    </View>
                    <PrivacyFilter>
                      <FinancialText
                        style={{
                          color: theme.reportsNumberPositive,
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
}: {
  label: ReactNode;
  direction: 'income' | 'expense';
  cleared: number;
  uncleared: number;
}) {
  const format = useFormat();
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
    </View>
  );
}
