import type {
  CreditCardEntity,
  CreditCardInvoice,
} from '@myfinances/core/types/models';

import { getDueItems } from './dueItems';
import type { UnclearedTransaction } from './dueItems';

const card = {
  id: 'card',
  name: 'Card',
  card_account_id: 'ledger',
  account_id: 'bank',
} as CreditCardEntity;

function entry(
  id: string,
  date: string,
  extra: Partial<UnclearedTransaction> = {},
): UnclearedTransaction {
  return {
    id,
    date,
    amount: -100,
    account: 'bank',
    notes: null,
    transfer_id: null,
    payee_name: id,
    ...extra,
  };
}

describe('getDueItems', () => {
  it('separates what is late from what is due in the next days', () => {
    const { late, upcoming } = getDueItems({
      today: '2026-12-25',
      uncleared: [
        entry('old', '2026-11-03'),
        entry('out', '2026-12-20', {
          transfer_id: 'in',
          transfer_acct: 'save',
        }),
        entry('in', '2026-12-20', { transfer_id: 'out', account: 'save' }),
        entry('today', '2026-12-25'),
        entry('far', '2027-01-20'),
        entry('charge', '2026-12-28', { account: 'ledger' }),
        entry('late-charge', '2026-12-01', { account: 'ledger' }),
      ],
      schedules: [],
      payees: [],
      cards: [card],
      invoices: [
        {
          id: 'bill',
          card_id: 'card',
          due_date: '2026-12-27',
          remaining_amount: 500,
        } as CreditCardInvoice,
      ],
    });

    expect(late.map(item => item.key)).toEqual(['old', 'late-charge', 'out']);
    expect(upcoming.map(item => item.key)).toEqual(['today', 'bill']);
  });
});
