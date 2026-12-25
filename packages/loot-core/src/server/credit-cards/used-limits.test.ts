import * as db from '#server/db';

import { app } from './app';

beforeEach(async () => {
  await global.emptyDatabase()();
});

describe('used credit limits', () => {
  it('counts purchases of later invoices and only money already paid in', async () => {
    await db.insertAccount({ id: 'bank', name: 'Banco' });
    const cardId = await app.handlers['credit-card-create']({
      name: 'Cartão',
      accountId: 'bank',
      limitAmount: 100000,
      closingDay: 10,
      dueDay: 20,
    });
    const card = (await app.handlers['credit-cards-get']()).find(
      item => item.id === cardId,
    );
    const add = (amount: number, date: string, cleared = true) =>
      db.insertTransaction({
        account: card?.card_account_id,
        amount,
        date,
        cleared,
      });

    await add(-10000, '2000-01-05');
    // Installments still to come.
    await add(-3000, '2999-01-05');
    await add(-3000, '2999-02-05');
    await add(4000, '2000-01-15');
    // A payment dated ahead has not left the bank yet.
    await add(5000, '2999-01-15');
    // A subscription not billed yet takes none of the limit.
    await add(-2990, '2000-01-08', false);

    expect(await app.handlers['credit-card-used-limits-get']()).toEqual({
      [cardId]: 12000,
    });
  });
});
