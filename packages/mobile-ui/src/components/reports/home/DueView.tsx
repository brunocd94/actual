import { useMemo } from 'react';
import { Trans, useTranslation } from 'react-i18next';

import { Button } from '@myfinances/components/button';
import { theme } from '@myfinances/components/theme';
import { View } from '@myfinances/components/view';
import * as monthUtils from '@myfinances/core/shared/months';
import { q } from '@myfinances/core/shared/query';

import { useCreditCardInvoices, useCreditCards } from '#credit-cards';
import { useAccounts } from '#hooks/useAccounts';
import { useDateFormat } from '#hooks/useDateFormat';
import { useNavigate } from '#hooks/useNavigate';
import { useOpenPending } from '#hooks/useOpenPending';
import { usePayees } from '#hooks/usePayees';
import { useQuery } from '#hooks/useQuery';
import { useSchedules } from '#hooks/useSchedules';
import { DAYS_AHEAD, getDueItems } from '#util/dueItems';
import type { DueItem, UnclearedTransaction } from '#util/dueItems';
import { getDueInvoicePath } from '#util/invoicePath';

import { Amount } from './Amount';
import { HomeCard } from './HomeCard';

// What is late, highlighted, and what is due in the next days.
export function DueView() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const openPending = useOpenPending();
  const dateFormat = useDateFormat() || 'MM/dd/yyyy';
  const today = monthUtils.currentDay();
  const limit = monthUtils.addDays(today, DAYS_AHEAD);
  const schedulesQuery = useMemo(() => q('schedules').select('*'), []);
  const { schedules, statuses } = useSchedules({ query: schedulesQuery });
  const { data: payees = [] } = usePayees();
  const { data: accounts = [] } = useAccounts();
  const { data: cards = [] } = useCreditCards();
  const { data: invoices = [] } = useCreditCardInvoices(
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
        .select([
          'id',
          'date',
          'amount',
          'account',
          'notes',
          'transfer_id',
          { transfer_acct: 'payee.transfer_acct' },
          { payee_name: 'payee.name' },
        ]),
    [limit],
  );
  const { late, upcoming } = getDueItems({
    today,
    uncleared: uncleared ?? [],
    schedules,
    statuses,
    payees,
    cards,
    invoices,
  });

  function getName(item: DueItem) {
    if (item.kind === 'invoice') {
      return t('Fatura {{name}}', { name: item.name });
    }
    const destination = accounts.find(a => a.id === item.transferTo)?.name;
    return destination
      ? t('Transferência para {{name}}', { name: destination })
      : item.name;
  }

  function open(item: DueItem) {
    if (item.kind === 'invoice') {
      void navigate(
        getDueInvoicePath(item.card, item.date.slice(0, 7), invoices),
      );
    } else {
      openPending({
        account: item.account,
        date: item.date,
        ...(item.kind === 'fixed'
          ? { scheduleId: item.scheduleId }
          : { transactionId: item.transactionId }),
      });
    }
  }

  const sections = [
    {
      id: 'late',
      title: t('Vencidos'),
      items: late,
      color: theme.errorText,
    },
    {
      id: 'upcoming',
      title: t('Próximos {{count}} dias', { count: DAYS_AHEAD }),
      items: upcoming,
      color: theme.pageTextSubdued,
    },
  ].filter(section => section.items.length > 0);

  return (
    <HomeCard
      testId="home-due"
      title={
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Trans>Vencimentos</Trans>
          {late.length > 0 && (
            <View
              data-testid="home-due-late-count"
              style={{
                padding: '2px 8px',
                borderRadius: 10,
                border: `1px solid ${theme.errorText}`,
                color: theme.errorText,
                fontSize: 11,
              }}
            >
              {t('{{count}} vencidos', { count: late.length })}
            </View>
          )}
        </View>
      }
      actionLabel={<Trans>Ver pendências</Trans>}
      onAction={() => void navigate('/pending')}
    >
      {sections.length === 0 && (
        <View style={{ fontSize: 12, color: theme.pageTextSubdued }}>
          <Trans>Nada vencido nem a vencer nos próximos dias.</Trans>
        </View>
      )}
      {sections.map(section => (
        <View
          key={section.id}
          data-testid={`home-due-${section.id}`}
          style={{
            gap: 4,
            paddingLeft: 8,
            borderLeft: `3px solid ${section.color}`,
          }}
        >
          <View style={{ fontSize: 12, fontWeight: 700, color: section.color }}>
            {section.title}
          </View>
          {section.items.map(item => (
            <Button
              key={item.key}
              variant="bare"
              onPress={() => open(item)}
              style={{
                gap: 8,
                padding: '2px 0',
                justifyContent: 'space-between',
                textAlign: 'left',
              }}
            >
              <View style={{ flex: 1, minWidth: 0 }}>
                <View>{getName(item)}</View>
                <View style={{ fontSize: 11, color: section.color }}>
                  {item.date === today
                    ? t('Vence hoje')
                    : monthUtils.format(item.date, dateFormat)}
                </View>
              </View>
              <Amount
                value={item.amount}
                style={{
                  fontWeight: 700,
                  color: item.transferTo
                    ? theme.pageText
                    : item.amount < 0
                      ? theme.reportsNumberNegative
                      : theme.reportsNumberPositive,
                }}
              />
            </Button>
          ))}
        </View>
      ))}
    </HomeCard>
  );
}
