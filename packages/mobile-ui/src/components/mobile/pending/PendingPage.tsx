import { useMemo } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router';

import { Button } from '@myfinances/components/button';
import { styles } from '@myfinances/components/styles';
import { Text } from '@myfinances/components/text';
import { theme } from '@myfinances/components/theme';
import { View } from '@myfinances/components/view';
import * as monthUtils from '@myfinances/core/shared/months';
import { q } from '@myfinances/core/shared/query';
import { getScheduledAmount } from '@myfinances/core/shared/schedules';
import type { ScheduleStatusType } from '@myfinances/core/shared/schedules';
import type {
  CreditCardEntity,
  CreditCardInvoice,
  ScheduleEntity,
} from '@myfinances/core/types/models';

import { MobileBackButton } from '#components/mobile/MobileBackButton';
import { mobileNavClearance } from '#components/mobile/MobileNavTabs';
import { CardMarker } from '#components/mobile/transactions/CardMarker';
import { stripInstallmentMetadata } from '#components/mobile/transactions/installments';
import { MobilePageHeader, Page } from '#components/Page';
import { useCreditCardInvoices, useCreditCards } from '#credit-cards';
import { useAccounts } from '#hooks/useAccounts';
import { useFormat } from '#hooks/useFormat';
import type { UseFormatResult } from '#hooks/useFormat';
import { useNavigate } from '#hooks/useNavigate';
import { useOpenPending } from '#hooks/useOpenPending';
import { usePayees } from '#hooks/usePayees';
import { useQuery } from '#hooks/useQuery';
import { useSchedules } from '#hooks/useSchedules';
import { getUnclearedToReview } from '#util/dueItems';
import { formatAccountAmount } from '#util/formatAccountAmount';
import { getDueInvoicePath } from '#util/invoicePath';
import { getNextClosingDate } from '#util/reminders';

import { ClosingSection } from './ClosingSection';

export type PendingSchedule = {
  schedule: ScheduleEntity;
  status: ScheduleStatusType;
};

// How far ahead something counts as about to be due.
const DAYS_AHEAD = 5;

// Late, or due in the next few days.
export function getPendingSchedules(
  schedules: readonly ScheduleEntity[],
  statuses: Map<string, ScheduleStatusType>,
  today: string,
  days = DAYS_AHEAD,
): PendingSchedule[] {
  const limit = monthUtils.addDays(today, days);
  return schedules
    .filter(schedule => {
      const status = statuses.get(schedule.id);
      return (
        !schedule.completed &&
        status !== 'paid' &&
        status !== 'completed' &&
        schedule.next_date != null &&
        schedule.next_date <= limit
      );
    })
    .map(schedule => ({
      schedule,
      status: statuses.get(schedule.id) ?? 'scheduled',
    }))
    .sort((left, right) =>
      left.schedule.next_date.localeCompare(right.schedule.next_date),
    );
}

export function getPendingInvoices(
  invoices: readonly CreditCardInvoice[],
  today: string,
  days = DAYS_AHEAD,
): CreditCardInvoice[] {
  const limit = monthUtils.addDays(today, days);
  return invoices
    .filter(
      invoice => invoice.remaining_amount > 0 && invoice.due_date <= limit,
    )
    .sort((left, right) => left.due_date.localeCompare(right.due_date));
}

type UnclearedTransaction = {
  id: string;
  date: string;
  amount: number;
  account: string;
  notes: string | null;
  transfer_id: string | null;
  payee_name: string | null;
};

export function PendingPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const openPending = useOpenPending();
  const format = useFormat();
  const schedulesQuery = useMemo(() => q('schedules').select('*'), []);
  const { schedules, statuses, isLoading } = useSchedules({
    query: schedulesQuery,
  });
  const { data: accounts = [] } = useAccounts();
  const { data: payees = [] } = usePayees();
  const { data: cards = [] } = useCreditCards();
  const today = monthUtils.currentDay();
  // The weekly summary asks for a longer window.
  const [searchParams] = useSearchParams();
  const days = Number(searchParams.get('days')) || DAYS_AHEAD;
  const limit = monthUtils.addDays(today, days);
  const { data: invoices = [], isPending: invoicesPending } =
    useCreditCardInvoices(
      monthUtils.lastDayOfMonth(monthUtils.addMonths(today, 2)),
    );
  const { data: uncleared } = useQuery<UnclearedTransaction>(
    () =>
      q('transactions')
        .filter({
          cleared: false,
          date: { $lte: limit },
          'account.closed': false,
          starting_balance_flag: false,
        })
        .options({ splits: 'none' })
        .orderBy({ date: 'asc' })
        .select([
          'id',
          'date',
          'amount',
          'account',
          'notes',
          'transfer_id',
          { payee_name: 'payee.name' },
        ]),
    [limit],
  );

  const pendingSchedules = getPendingSchedules(
    schedules,
    statuses,
    today,
    days,
  );
  const pendingInvoices = getPendingInvoices(invoices, today, days);
  const cardAccountIds = cards.flatMap(card =>
    card.card_account_id ? [card.card_account_id] : [],
  );
  // A card charge ahead of its date is due with its invoice.
  const toReview = getUnclearedToReview(uncleared ?? [], cardAccountIds).filter(
    item => item.date <= today || !cardAccountIds.includes(item.account),
  );
  const closings = cards.flatMap(card => {
    if (card.tombstone) {
      return [];
    }
    const date = getNextClosingDate(card.closing_day, today);
    return date <= limit ? [{ card, date }] : [];
  });

  function openSchedule(schedule: ScheduleEntity) {
    openPending({
      account: schedule._account,
      date: schedule.next_date,
      scheduleId: schedule.id,
    });
  }

  const missed = pendingSchedules.filter(
    item => item.schedule.next_date < today,
  );
  const dueSoon = pendingSchedules.filter(
    item => item.schedule.next_date >= today,
  );

  return (
    <Page
      header={
        <MobilePageHeader
          title={t('Pendências')}
          leftContent={<MobileBackButton onPress={() => navigate(-1)} />}
        />
      }
      padding={0}
    >
      <View
        style={{
          flex: 1,
          gap: 12,
          padding: '12px',
          paddingBottom: mobileNavClearance(),
        }}
      >
        {isLoading || invoicesPending ? (
          <Text style={{ color: theme.pageTextSubdued }}>
            <Trans>Loading...</Trans>
          </Text>
        ) : (
          <>
            <PendingSection
              title={t('Vencidas')}
              items={missed}
              emptyMessage={t('Nenhuma pendência atrasada')}
              tone="error"
              accounts={accounts}
              payees={payees}
              format={format}
              onOpen={openSchedule}
            />
            <PendingSection
              title={t('Vencem nos próximos {{number}} dias', { number: days })}
              items={dueSoon}
              emptyMessage={t('Nada vence nos próximos {{number}} dias', {
                number: days,
              })}
              tone="warning"
              accounts={accounts}
              payees={payees}
              format={format}
              onOpen={openSchedule}
            />
            <UnclearedSection
              transactions={toReview}
              accounts={accounts}
              format={format}
              onOpen={id => {
                const item = toReview.find(entry => entry.id === id);
                if (item) {
                  openPending({
                    account: item.account,
                    date: item.date,
                    transactionId: item.id,
                  });
                }
              }}
            />
            <ClosingSection closings={closings} />
            <PendingInvoiceSection
              invoices={pendingInvoices}
              cards={cards}
              accounts={accounts}
              format={format}
              onOpen={(invoice, card) =>
                void navigate(
                  getDueInvoicePath(
                    card,
                    invoice.due_date.slice(0, 7),
                    invoices,
                  ),
                )
              }
              onPay={(invoice, card) => {
                const paymentAccount = accounts.find(
                  account => account.id === card.account_id,
                );
                if (!paymentAccount || !card.card_account_id) {
                  return;
                }
                const params = new URLSearchParams({
                  type: 'transfer',
                  account: paymentAccount.id,
                  card: card.id,
                  amount: String(invoice.remaining_amount / 100),
                });
                void navigate(`/transactions/new?${params.toString()}`);
              }}
            />
          </>
        )}
      </View>
    </Page>
  );
}

type AccountItem = {
  id: string;
  name: string;
};

type PayeeItem = {
  id: string;
  name: string;
};

function PendingSection({
  title,
  items,
  emptyMessage,
  tone,
  accounts,
  payees,
  format,
  onOpen,
}: {
  title: string;
  items: PendingSchedule[];
  emptyMessage: string;
  tone: 'error' | 'warning' | 'info';
  accounts: readonly AccountItem[];
  payees: readonly PayeeItem[];
  format: UseFormatResult;
  onOpen: (schedule: ScheduleEntity) => void;
}) {
  const toneColor =
    tone === 'error'
      ? theme.error
      : tone === 'warning'
        ? theme.warning
        : theme.info;

  return (
    <View
      style={{
        flexShrink: 0,
        borderWidth: 1,
        borderColor: theme.settingsCardBorder,
        borderRadius: 14,
        backgroundColor: theme.settingsCardBackground,
        overflow: 'hidden',
      }}
    >
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: 8,
          padding: '12px',
          borderBottomWidth: 1,
          borderBottomColor: theme.settingsCardBorder,
        }}
      >
        <View
          style={{
            width: 8,
            height: 8,
            borderRadius: 8,
            backgroundColor: toneColor,
          }}
        />
        <Text style={{ fontWeight: 700 }}>{title}</Text>
      </View>
      {items.length === 0 ? (
        <Text
          style={{
            padding: 12,
            color: theme.pageTextSubdued,
            fontSize: 13,
          }}
        >
          {emptyMessage}
        </Text>
      ) : (
        items.map(({ schedule }) => {
          const amount = getScheduledAmount(schedule._amount);
          const payee = payees.find(item => item.id === schedule._payee);
          const account = accounts.find(item => item.id === schedule._account);
          return (
            <Button
              key={schedule.id}
              variant="bare"
              onPress={() => onOpen(schedule)}
              style={{
                width: '100%',
                minHeight: 68,
                justifyContent: 'space-between',
                borderRadius: 0,
                borderBottomWidth: 1,
                borderBottomColor: theme.settingsCardBorder,
                padding: '8px 12px',
              }}
            >
              <View
                style={{
                  flex: 1,
                  minWidth: 0,
                  gap: 2,
                  alignItems: 'flex-start',
                  textAlign: 'left',
                }}
              >
                <Text style={{ fontWeight: 700 }}>
                  {schedule.name || payee?.name || account?.name || (
                    <Trans>Scheduled transaction</Trans>
                  )}
                </Text>
                <Text style={{ color: theme.pageTextSubdued, fontSize: 12 }}>
                  {schedule.next_date
                    ? monthUtils.format(schedule.next_date, 'dd/MM/yyyy')
                    : ''}
                  {account?.name ? ` · ${account.name}` : ''}
                </Text>
              </View>
              <Text
                style={{
                  ...styles.tnum,
                  color:
                    amount >= 0 ? theme.numberPositive : theme.numberNegative,
                  fontWeight: 700,
                }}
              >
                {amount >= 0 ? '+' : ''}
                {formatAccountAmount(amount, format)}
              </Text>
            </Button>
          );
        })
      )}
    </View>
  );
}

function UnclearedSection({
  transactions,
  accounts,
  format,
  onOpen,
}: {
  transactions: readonly UnclearedTransaction[];
  accounts: readonly AccountItem[];
  format: UseFormatResult;
  onOpen: (id: string) => void;
}) {
  const { t } = useTranslation();

  return (
    <View
      data-testid="pending-uncleared"
      style={{
        flexShrink: 0,
        borderWidth: 1,
        borderColor: theme.settingsCardBorder,
        borderRadius: 14,
        backgroundColor: theme.settingsCardBackground,
        overflow: 'hidden',
      }}
    >
      <View
        style={{
          padding: '12px',
          borderBottomWidth: 1,
          borderBottomColor: theme.settingsCardBorder,
        }}
      >
        <Text style={{ fontWeight: 700 }}>{t('Não efetivadas')}</Text>
      </View>
      {transactions.length === 0 ? (
        <Text
          style={{
            padding: 12,
            color: theme.pageTextSubdued,
            fontSize: 13,
          }}
        >
          <Trans>Tudo efetivado até hoje</Trans>
        </Text>
      ) : (
        transactions.map(transaction => (
          <Button
            key={transaction.id}
            variant="bare"
            onPress={() => onOpen(transaction.id)}
            style={{
              width: '100%',
              minHeight: 56,
              justifyContent: 'space-between',
              gap: 8,
              borderRadius: 0,
              borderBottomWidth: 1,
              borderBottomColor: theme.settingsCardBorder,
              padding: '8px 12px',
            }}
          >
            <View
              style={{
                flex: 1,
                minWidth: 0,
                gap: 2,
                alignItems: 'flex-start',
                textAlign: 'left',
              }}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <CardMarker accountIds={[transaction.account]} />
                <Text style={{ fontWeight: 700 }}>
                  {stripInstallmentMetadata(transaction.notes ?? '') ||
                    transaction.payee_name}
                </Text>
              </View>
              <Text style={{ color: theme.pageTextSubdued, fontSize: 12 }}>
                {monthUtils.format(transaction.date, 'dd/MM/yyyy')} ·{' '}
                {accounts.find(item => item.id === transaction.account)?.name}
                {transaction.date < monthUtils.currentDay() && (
                  <Text style={{ color: theme.errorText, fontWeight: 700 }}>
                    {' · '}
                    <Trans>Vencida</Trans>
                  </Text>
                )}
              </Text>
            </View>
            <Text
              style={{
                ...styles.tnum,
                color:
                  transaction.amount >= 0
                    ? theme.numberPositive
                    : theme.numberNegative,
                fontWeight: 700,
              }}
            >
              {formatAccountAmount(transaction.amount, format)}
            </Text>
          </Button>
        ))
      )}
    </View>
  );
}

function PendingInvoiceSection({
  invoices,
  cards,
  accounts,
  format,
  onOpen,
  onPay,
}: {
  invoices: readonly CreditCardInvoice[];
  cards: readonly CreditCardEntity[];
  accounts: readonly AccountItem[];
  format: UseFormatResult;
  onOpen: (invoice: CreditCardInvoice, card: CreditCardEntity) => void;
  onPay: (invoice: CreditCardInvoice, card: CreditCardEntity) => void;
}) {
  const { t } = useTranslation();
  const today = monthUtils.currentDay();
  const unpaidCards = invoices
    .map(invoice => ({
      invoice,
      card: cards.find(card => card.id === invoice.card_id),
    }))
    .filter(
      (item): item is { invoice: CreditCardInvoice; card: CreditCardEntity } =>
        item.card != null,
    );

  return (
    <View
      style={{
        flexShrink: 0,
        borderWidth: 1,
        borderColor: theme.settingsCardBorder,
        borderRadius: 14,
        backgroundColor: theme.settingsCardBackground,
        overflow: 'hidden',
      }}
    >
      <View
        style={{
          padding: '12px',
          borderBottomWidth: 1,
          borderBottomColor: theme.settingsCardBorder,
        }}
      >
        <Text style={{ fontWeight: 700 }}>{t('Faturas de cartão')}</Text>
      </View>
      {unpaidCards.length === 0 ? (
        <Text
          style={{
            padding: 12,
            color: theme.pageTextSubdued,
            fontSize: 13,
          }}
        >
          <Trans>Nenhuma fatura pendente</Trans>
        </Text>
      ) : (
        unpaidCards.map(({ invoice, card }) => {
          const paymentAccount = accounts.find(
            account => account.id === card.account_id,
          );
          return (
            <View
              key={invoice.id}
              style={{
                gap: 8,
                padding: 12,
                borderBottomWidth: 1,
                borderBottomColor: theme.settingsCardBorder,
              }}
            >
              <Button
                variant="bare"
                onPress={() => onOpen(invoice, card)}
                style={{
                  // The button clips what passes its edge, first letters included.
                  padding: '0 2px',
                  textAlign: 'left',
                  justifyContent: 'space-between',
                  gap: 8,
                }}
              >
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={{ fontWeight: 700 }}>{card.name}</Text>
                  <Text
                    style={{
                      color:
                        invoice.due_date < today
                          ? theme.error
                          : theme.pageTextSubdued,
                      fontSize: 12,
                    }}
                  >
                    <Trans>Vencimento</Trans>:{' '}
                    {monthUtils.format(invoice.due_date, 'dd/MM/yyyy')}
                  </Text>
                </View>
                <Text
                  style={{
                    ...styles.tnum,
                    color: theme.numberNegative,
                    fontWeight: 700,
                  }}
                >
                  {formatAccountAmount(invoice.remaining_amount, format)}
                </Text>
              </Button>
              <Button
                variant="primary"
                isDisabled={!paymentAccount}
                onPress={() => onPay(invoice, card)}
                style={{ minHeight: styles.mobileMinHeight }}
              >
                <Trans>Pay invoice</Trans>
              </Button>
            </View>
          );
        })
      )}
    </View>
  );
}
