import { useMemo } from 'react';
import { Trans, useTranslation } from 'react-i18next';

import { Button } from '@actual-app/components/button';
import { styles } from '@actual-app/components/styles';
import { Text } from '@actual-app/components/text';
import { theme } from '@actual-app/components/theme';
import { View } from '@actual-app/components/view';
import * as monthUtils from '@actual-app/core/shared/months';
import { q } from '@actual-app/core/shared/query';
import { getScheduledAmount } from '@actual-app/core/shared/schedules';
import type { ScheduleStatusType } from '@actual-app/core/shared/schedules';
import type {
  CreditCardEntity,
  CreditCardInvoice,
  ScheduleEntity,
} from '@actual-app/core/types/models';

import { MobileBackButton } from '#components/mobile/MobileBackButton';
import { MOBILE_NAV_HEIGHT } from '#components/mobile/MobileNavTabs';
import { MobilePageHeader, Page } from '#components/Page';
import { useCreditCardInvoices, useCreditCards } from '#credit-cards';
import { useAccounts } from '#hooks/useAccounts';
import { useFormat } from '#hooks/useFormat';
import type { UseFormatResult } from '#hooks/useFormat';
import { useNavigate } from '#hooks/useNavigate';
import { usePayees } from '#hooks/usePayees';
import { useSchedules } from '#hooks/useSchedules';
import { formatAccountAmount } from '#util/formatAccountAmount';

export type PendingSchedule = {
  schedule: ScheduleEntity;
  status: ScheduleStatusType;
};

export function getPendingSchedules(
  schedules: readonly ScheduleEntity[],
  statuses: Map<string, ScheduleStatusType>,
): PendingSchedule[] {
  return schedules
    .filter(schedule => {
      if (schedule.completed) {
        return false;
      }
      const status = statuses.get(schedule.id);
      return status === 'missed' || status === 'due' || status === 'upcoming';
    })
    .map(schedule => ({
      schedule,
      status: statuses.get(schedule.id) ?? 'scheduled',
    }))
    .sort((left, right) => {
      const leftDate = left.schedule.next_date ?? '9999-12-31';
      const rightDate = right.schedule.next_date ?? '9999-12-31';
      return leftDate.localeCompare(rightDate);
    });
}

export function getPendingInvoices(
  invoices: readonly CreditCardInvoice[],
): CreditCardInvoice[] {
  return invoices
    .filter(invoice => invoice.remaining_amount > 0)
    .sort((left, right) => left.due_date.localeCompare(right.due_date));
}

export function PendingPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const format = useFormat();
  const schedulesQuery = useMemo(() => q('schedules').select('*'), []);
  const { schedules, statuses, isLoading } = useSchedules({
    query: schedulesQuery,
  });
  const { data: accounts = [] } = useAccounts();
  const { data: payees = [] } = usePayees();
  const { data: cards = [] } = useCreditCards();
  const { data: invoices = [], isPending: invoicesPending } =
    useCreditCardInvoices();

  const pendingSchedules = getPendingSchedules(schedules, statuses);
  const pendingInvoices = getPendingInvoices(invoices);
  const today = monthUtils.currentDay();

  // Recurring schedules are fixed entries; one-off ones use the full editor.
  function openSchedule(schedule: ScheduleEntity) {
    const base = typeof schedule._date === 'object' ? 'fixed' : 'schedules';
    void navigate(`/${base}/${schedule.id}`);
  }

  const missed = pendingSchedules.filter(item => item.status === 'missed');
  const dueToday = pendingSchedules.filter(
    item =>
      item.status === 'due' ||
      (item.schedule.next_date === today && item.status !== 'missed'),
  );
  const upcoming = pendingSchedules.filter(
    item => item.status === 'upcoming' && item.schedule.next_date !== today,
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
          paddingBottom: MOBILE_NAV_HEIGHT,
        }}
      >
        {isLoading || invoicesPending ? (
          <Text style={{ color: theme.pageTextSubdued }}>
            <Trans>Loading...</Trans>
          </Text>
        ) : (
          <>
            <PendingSection
              title={t('Atrasadas')}
              items={missed}
              emptyMessage={t('Nenhuma pendência atrasada')}
              tone="error"
              accounts={accounts}
              payees={payees}
              format={format}
              onOpen={openSchedule}
            />
            <PendingSection
              title={t('Vencem hoje')}
              items={dueToday}
              emptyMessage={t('Nada vence hoje')}
              tone="warning"
              accounts={accounts}
              payees={payees}
              format={format}
              onOpen={openSchedule}
            />
            <PendingSection
              title={t('Próximas')}
              items={upcoming}
              emptyMessage={t('Nenhuma pendência próxima')}
              tone="info"
              accounts={accounts}
              payees={payees}
              format={format}
              onOpen={openSchedule}
            />
            <PendingInvoiceSection
              invoices={pendingInvoices}
              cards={cards}
              accounts={accounts}
              format={format}
              onPay={(invoice, card) => {
                const paymentAccount = accounts.find(
                  account => account.id === card.account_id,
                );
                if (!paymentAccount || !card.card_account_id) {
                  return;
                }
                const params = new URLSearchParams({
                  type: 'transfer',
                  account: paymentAccount.name,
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
              <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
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

function PendingInvoiceSection({
  invoices,
  cards,
  accounts,
  format,
  onPay,
}: {
  invoices: readonly CreditCardInvoice[];
  cards: readonly CreditCardEntity[];
  accounts: readonly AccountItem[];
  format: UseFormatResult;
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
              <View
                style={{
                  flexDirection: 'row',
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
              </View>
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
