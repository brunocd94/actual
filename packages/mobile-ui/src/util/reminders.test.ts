import type { DueItem } from './dueItems';
import {
  DEFAULT_REMINDER_SETTINGS,
  getReminderHistory,
  planReminders,
} from './reminders';

const settings = { ...DEFAULT_REMINDER_SETTINGS, enabled: true };
const card = {
  id: 'card',
  name: 'Card',
  closing_day: 31,
  limit_amount: 1000,
};
const bill: DueItem = {
  kind: 'fixed',
  key: 'bill',
  scheduleId: 'bill',
  date: '2026-02-10',
  amount: -5000,
  name: 'Internet',
};
const base = {
  settings,
  now: new Date(2026, 1, 8, 12, 0).getTime(),
  today: '2026-02-08',
  items: [bill],
  cards: [card],
  usedLimits: {},
  limitAt: {},
  formatAmount: String,
};

function keys(reminders: { key: string }[]) {
  return reminders.map(reminder => reminder.key);
}

describe('planReminders', () => {
  it('warns the day before, on the day and while it is late', () => {
    const found = keys(planReminders(base).reminders);

    expect(found).toContain('bills:2026-02-09');
    expect(found).toContain('bills:2026-02-10');
    expect(found).toContain('overdue:2026-02-11');
    expect(found).not.toContain('overdue:2026-02-10');
  });

  it('takes the last day of a short month as the closing day', () => {
    expect(keys(planReminders(base).reminders)).toContain(
      'closing:card:2026-02-28',
    );
  });

  it('warns once about a card over 90% of its limit', () => {
    const over = { ...base, usedLimits: { card: 901 } };
    const first = planReminders(over);

    expect(keys(first.reminders)).toContain('limit:card');

    const later = planReminders({
      ...over,
      limitAt: first.limitAt,
      now: first.limitAt.card + 1,
    });

    expect(keys(later.reminders)).not.toContain('limit:card');
  });

  it('sends only the summary on the chosen weekday', () => {
    const { reminders } = planReminders({
      ...base,
      settings: { ...settings, frequency: 'weekly', weekday: 1 },
    });

    expect(reminders[0]).toMatchObject({
      key: 'summary:2026-02-09',
      path: '/pending?days=7',
    });
    expect(reminders).toHaveLength(8);
  });

  it('keeps what was delivered in the history', () => {
    const { reminders, limitAt } = planReminders(base);
    const history = getReminderHistory(
      { scheduled: reminders, history: [], limitAt },
      reminders[0].at,
    );

    expect(history).toEqual([reminders[0]]);
  });
});
