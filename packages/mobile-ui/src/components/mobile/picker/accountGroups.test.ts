import type {
  AccountEntity,
  CreditCardEntity,
} from '@myfinances/core/types/models';

import { getAccountGroups } from './accountGroups';

const accounts = ['bank', 'kept', 'gone'].map(
  id => ({ id, name: id }) as AccountEntity,
);
const cards = [
  { id: 'a', name: 'Kept', card_account_id: 'kept' },
  { id: 'b', name: 'Gone', card_account_id: 'gone', tombstone: true },
] as CreditCardEntity[];

describe('getAccountGroups', () => {
  it('offers neither a deleted card nor its ledger account', () => {
    expect(
      getAccountGroups(accounts, cards, {
        accounts: 'Accounts',
        cards: 'Cards',
      }).map(group => group.options.map(option => option.value)),
    ).toEqual([['bank'], ['kept']]);
  });
});
