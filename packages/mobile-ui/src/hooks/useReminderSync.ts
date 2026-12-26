import { useEffect, useEffectEvent, useMemo, useState } from 'react';

import { App as CapacitorApp } from '@capacitor/app';
import * as monthUtils from '@myfinances/core/shared/months';
import { q } from '@myfinances/core/shared/query';

import {
  useCreditCardInvoices,
  useCreditCards,
  useCreditCardUsedLimits,
} from '#credit-cards';
import { getDueItems } from '#util/dueItems';
import type { UnclearedTransaction } from '#util/dueItems';
import { formatAccountAmount } from '#util/formatAccountAmount';
import {
  listenReminderTaps,
  replaceScheduledReminders,
} from '#util/reminderDevice';
import {
  DEFAULT_REMINDER_SETTINGS,
  getReminderHistory,
  planReminders,
  REMINDER_DAYS,
} from '#util/reminders';

import { useFormat } from './useFormat';
import { useLocalPref } from './useLocalPref';
import { useNavigate } from './useNavigate';
import { usePayees } from './usePayees';
import { useQuery } from './useQuery';
import { useSchedules } from './useSchedules';

// Changes often come in a row.
const DELAY_MS = 1000;

// Keeps the notifications of the days ahead scheduled with what is in the app.
export function useReminderSync() {
  const navigate = useNavigate();
  const format = useFormat();
  const [settings = DEFAULT_REMINDER_SETTINGS] = useLocalPref(
    'ui.reminderSettings',
  );
  const [state, setState] = useLocalPref('ui.reminders');
  const [resumed, setResumed] = useState(0);
  const today = monthUtils.currentDay();
  const limit = monthUtils.addDays(today, REMINDER_DAYS);

  const categoryKey = Object.values(settings.categories).join();
  const schedulesQuery = useMemo(() => q('schedules').select('*'), []);
  const { schedules, statuses, isLoading } = useSchedules({
    query: schedulesQuery,
  });
  const { data: payees } = usePayees();
  const { data: cards } = useCreditCards();
  const { data: invoices } = useCreditCardInvoices(
    monthUtils.lastDayOfMonth(monthUtils.addMonths(today, 2)),
  );
  const { data: usedLimits } = useCreditCardUsedLimits();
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

  const schedule = useEffectEvent(async () => {
    if (isLoading || !payees || !cards || !invoices || !uncleared) {
      return;
    }
    const now = Date.now();
    const { late, upcoming } = getDueItems({
      today,
      uncleared,
      schedules,
      statuses,
      payees,
      cards,
      invoices,
      days: REMINDER_DAYS + 7,
    });
    const { reminders, limitAt } = planReminders({
      settings,
      now,
      today,
      items: [...late, ...upcoming],
      cards,
      usedLimits: usedLimits ?? {},
      limitAt: state?.limitAt ?? {},
      formatAmount: amount => formatAccountAmount(amount, format),
    });
    const history = getReminderHistory(state, now);
    const isShown = await replaceScheduledReminders(reminders);
    setState({ scheduled: isShown ? reminders : [], history, limitAt });
  });

  useEffect(() => {
    const timer = window.setTimeout(() => {
      schedule().catch(error => {
        console.error('Failed to schedule the notifications:', error);
      });
    }, DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [
    settings.enabled,
    settings.frequency,
    settings.time,
    settings.weekday,
    categoryKey,
    today,
    resumed,
    isLoading,
    schedules,
    statuses,
    payees,
    cards,
    invoices,
    usedLimits,
    uncleared,
  ]);

  useEffect(() => {
    const listener = CapacitorApp.addListener(
      'appStateChange',
      ({ isActive }) => {
        if (isActive) {
          setResumed(count => count + 1);
        }
      },
    );
    return () => void listener.then(handle => handle.remove());
  }, []);

  const openScreen = useEffectEvent((path: string) => void navigate(path));
  useEffect(() => listenReminderTaps(path => openScreen(path)), []);
}
