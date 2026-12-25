import { getScheduledAmount } from '@myfinances/core/shared/schedules';
import { integerToAmount } from '@myfinances/core/shared/util';
import type {
  CategoryEntity,
  CreditCardEntity,
  PayeeEntity,
  ScheduleEntity,
} from '@myfinances/core/types/models';

import { getFixedEntryType } from './fixedEntries';

// The new entry screen already filled with what a fixed entry expects, so
// saving it is what confirms it.
export function getConfirmFixedPath({
  schedule,
  payees,
  categories,
  cards,
  today,
}: {
  schedule: ScheduleEntity;
  payees: readonly PayeeEntity[];
  categories: readonly CategoryEntity[];
  cards: readonly Pick<CreditCardEntity, 'id' | 'card_account_id'>[];
  today: string;
}) {
  const type = getFixedEntryType(schedule, payees);
  const card = cards.find(item => item.card_account_id === schedule._account);
  const categoryId = schedule._actions?.find(
    action => action.op === 'set' && action.field === 'category',
  )?.value;
  const category = categories.find(item => item.id === categoryId);
  const due = schedule.next_date;

  const params = new URLSearchParams({
    type: card && type === 'expense' ? 'card' : type,
    schedule: schedule.id,
    due,
    // Confirming ahead of time records it today.
    date: due > today ? today : due,
    amount: String(
      Math.abs(integerToAmount(getScheduledAmount(schedule._amount))),
    ),
    cleared: 'true',
    notes: schedule.name ?? '',
  });
  if (card) {
    params.set('card', card.id);
  }
  if (schedule._account) {
    params.set('account', schedule._account);
  }
  if (schedule._payee) {
    params.set('payeeId', schedule._payee);
  }
  if (category) {
    params.set('category', category.name);
  }
  return `/transactions/new?${params.toString()}`;
}
