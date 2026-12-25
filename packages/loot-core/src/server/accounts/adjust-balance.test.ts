import * as db from '#server/db';

import { app } from './app';

beforeEach(async () => {
  await global.emptyDatabase()();
});

describe('adjusting an account balance', () => {
  it('records the difference as income or expense', async () => {
    const id = await app.handlers['account-create']({ name: 'Banco' });
    const adjust = (balance: number) =>
      app.handlers['account-adjust-balance']({ id, balance });

    expect(await adjust(10000)).toBe(10000);
    expect(await adjust(10006)).toBe(6);
    expect(await adjust(-50)).toBe(-10056);
    expect(await adjust(-50)).toBe(0);

    const rows = await db.all<{ amount: number; is_income: number }>(
      `SELECT t.amount, c.is_income FROM v_transactions t
       JOIN categories c ON c.id = t.category
       WHERE t.notes = 'Ajuste' AND c.name = 'Ajuste' ORDER BY t.sort_order`,
    );
    expect(rows).toEqual([
      { amount: 10000, is_income: 1 },
      { amount: 6, is_income: 1 },
      { amount: -10056, is_income: 0 },
    ]);
  });
});
