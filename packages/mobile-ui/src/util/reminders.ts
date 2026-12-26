import * as monthUtils from '@myfinances/core/shared/months';
import type {
  Reminder,
  ReminderSettings,
  ReminderState,
} from '@myfinances/core/types/prefs';
import { t } from 'i18next';

import type { DueItem } from './dueItems';

export const DEFAULT_REMINDER_SETTINGS: ReminderSettings = {
  enabled: false,
  frequency: 'daily',
  time: '09:00',
  weekday: 1,
  categories: {
    bills: true,
    invoices: true,
    closing: true,
    limit: true,
    overdue: true,
    income: true,
  },
};

// How far ahead reminders are left scheduled; opening the app renews them.
export const REMINDER_DAYS = 30;
const SUMMARY_WEEKS = 8;
const INVOICE_DAYS_BEFORE = 3;
const LIMIT_SHARE = 0.9;
const HISTORY_SIZE = 30;
const NAMES_SHOWN = 3;

type Card = {
  id: string;
  name: string;
  closing_day: number;
  limit_amount: number;
  tombstone?: unknown;
};

function toTime(day: string, time: string) {
  const [year, month, date] = day.split('-').map(Number);
  const [hours, minutes] = time.split(':').map(Number);
  return new Date(year, month - 1, date, hours, minutes).getTime();
}

function getWeekday(day: string) {
  return new Date(toTime(day, '12:00')).getDay();
}

// Short months close on their last day.
function closingDateIn(closingDay: number, month: string) {
  const lastDay = Number(monthUtils.lastDayOfMonth(month).slice(8));
  const day = String(Math.min(closingDay, lastDay)).padStart(2, '0');
  return `${month}-${day}`;
}

export function getNextClosingDate(closingDay: number, today: string) {
  const month = monthUtils.getMonth(today);
  const date = closingDateIn(closingDay, month);
  return date >= today
    ? date
    : closingDateIn(closingDay, monthUtils.addMonths(month, 1));
}

// The reminders to leave scheduled, assuming nothing changes until then.
export function planReminders({
  settings,
  now,
  today,
  items,
  cards,
  usedLimits,
  limitAt,
  formatAmount,
}: {
  settings: ReminderSettings;
  now: number;
  today: string;
  // Everything not settled, late or due in the days ahead.
  items: readonly DueItem[];
  cards: readonly Card[];
  usedLimits: Record<string, number>;
  limitAt: Record<string, number>;
  formatAmount: (amount: number) => string;
}): { reminders: Reminder[]; limitAt: Record<string, number> } {
  if (!settings.enabled) {
    return { reminders: [], limitAt };
  }

  const days = Array.from({ length: REMINDER_DAYS }, (_, index) =>
    monthUtils.addDays(today, index),
  );

  if (settings.frequency === 'weekly') {
    const reminders = Array.from({ length: SUMMARY_WEEKS * 7 }, (_, index) =>
      monthUtils.addDays(today, index),
    )
      .filter(day => getWeekday(day) === settings.weekday)
      .map(day => ({
        key: `summary:${day}`,
        at: toTime(day, settings.time),
        title: t('Seu resumo semanal chegou'),
        body: t('Toque para ver os próximos 7 dias.'),
        path: '/pending?days=7',
      }))
      .filter(reminder => reminder.at > now);
    return { reminders, limitAt };
  }

  const { categories } = settings;
  const describe = (list: readonly DueItem[]) => {
    const names = list
      .slice(0, NAMES_SHOWN)
      .map(
        item =>
          `${item.name || t('Transferência')} (${formatAmount(Math.abs(item.amount))})`,
      )
      .join(', ');
    return list.length > NAMES_SHOWN
      ? t('{{names}} e mais {{number}}', {
          names,
          number: list.length - NAMES_SHOWN,
        })
      : names;
  };
  const invoices = items.filter(item => item.kind === 'invoice');
  const entries = items.filter(item => item.kind !== 'invoice');
  const incomes = entries.filter(item => item.amount > 0 && !item.transferTo);
  const bills = entries.filter(item => item.amount < 0 || item.transferTo);
  const openCards = cards.filter(card => !card.tombstone);

  const reminders: Reminder[] = [];
  for (const day of days) {
    const at = toTime(day, settings.time);
    if (at <= now) {
      continue;
    }
    const add = (key: string, title: string, body: string, path: string) =>
      reminders.push({ key: `${key}:${day}`, at, title, body, path });
    const tomorrow = monthUtils.addDays(day, 1);

    if (categories.bills) {
      const dueToday = bills.filter(item => item.date === day);
      const dueNext = bills.filter(item => item.date === tomorrow);
      const body = [
        dueToday.length && t('Hoje: {{names}}', { names: describe(dueToday) }),
        dueNext.length && t('Amanhã: {{names}}', { names: describe(dueNext) }),
      ]
        .filter(Boolean)
        .join('. ');
      if (body) {
        add('bills', t('Contas a vencer'), body, '/pending');
      }
    }

    if (categories.income) {
      const expected = incomes.filter(item => item.date === day);
      if (expected.length) {
        add(
          'income',
          t('Receitas esperadas'),
          t('Confirme o recebimento: {{names}}', {
            names: describe(expected),
          }),
          '/pending',
        );
      }
    }

    if (categories.invoices) {
      const soon = monthUtils.addDays(day, INVOICE_DAYS_BEFORE);
      const dueToday = invoices.filter(item => item.date === day);
      const dueSoon = invoices.filter(item => item.date === soon);
      const body = [
        dueToday.length &&
          t('Vence hoje: {{names}}', { names: describe(dueToday) }),
        dueSoon.length &&
          t('Vence em {{number}} dias: {{names}}', {
            number: INVOICE_DAYS_BEFORE,
            names: describe(dueSoon),
          }),
      ]
        .filter(Boolean)
        .join('. ');
      if (body) {
        add('invoices', t('Faturas de cartão'), body, '/pending');
      }
    }

    if (categories.closing) {
      for (const card of openCards) {
        if (getNextClosingDate(card.closing_day, day) === day) {
          add(
            `closing:${card.id}`,
            t('Fechamento da fatura'),
            t('A fatura do cartão {{name}} fecha hoje.', { name: card.name }),
            '/cards',
          );
        }
      }
    }

    if (categories.overdue) {
      const late = items.filter(item => item.date < day);
      if (late.length) {
        add(
          'overdue',
          t('Vencidos'),
          t('Em atraso ({{number}}): {{names}}', {
            number: late.length,
            names: describe(late),
          }),
          '/pending',
        );
      }
    }
  }

  // A card over the limit is warned about once, until it drops back under it.
  const warned: Record<string, number> = {};
  if (categories.limit) {
    const next = days
      .map(day => toTime(day, settings.time))
      .find(at => at > now);
    for (const card of openCards) {
      const isOver =
        card.limit_amount > 0 &&
        (usedLimits[card.id] ?? 0) > card.limit_amount * LIMIT_SHARE;
      if (!isOver || next === undefined) {
        continue;
      }
      const delivered = limitAt[card.id] <= now;
      warned[card.id] = delivered ? limitAt[card.id] : next;
      if (!delivered) {
        reminders.push({
          key: `limit:${card.id}`,
          at: next,
          title: t('Limite do cartão'),
          body: t('{{name}} passou de 90% do limite.', { name: card.name }),
          path: '/cards',
        });
      }
    }
  }

  return {
    reminders: reminders.sort((left, right) => left.at - right.at),
    limitAt: warned,
  };
}

// Those whose time has passed were delivered, newest first.
export function getReminderHistory(
  state: ReminderState | undefined,
  now: number,
) {
  const delivered = (state?.scheduled ?? []).filter(item => item.at <= now);
  const known = new Set(delivered.map(item => `${item.key}:${item.at}`));
  return [
    ...delivered,
    ...(state?.history ?? []).filter(
      item => !known.has(`${item.key}:${item.at}`),
    ),
  ]
    .sort((left, right) => right.at - left.at)
    .slice(0, HISTORY_SIZE);
}
