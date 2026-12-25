import { app as accountsApp } from '#server/accounts/app';
import * as db from '#server/db';

import { app } from './app';

beforeEach(async () => {
  await global.emptyDatabase()();
});

describe('credit cards app', () => {
  it('creates a card with a separate transaction account', async () => {
    const bankAccountId = await accountsApp.handlers['account-create']({
      name: 'Banco',
    });

    const cardId = await app.handlers['credit-card-create']({
      name: 'Cartão principal',
      institution: 'Banco',
      accountId: bankAccountId,
      limitAmount: 250000,
      closingDay: 20,
      dueDay: 5,
      color: '#123456',
    });

    const cards = await app.handlers['credit-cards-get']();
    const card = cards.find(({ id }) => id === cardId);
    expect(card).toMatchObject({
      name: 'Cartão principal',
      institution: 'Banco',
      account_id: bankAccountId,
      limit_amount: 250000,
      closing_day: 20,
      due_day: 5,
      color: '#123456',
      tombstone: false,
    });
    expect(card?.card_account_id).toBeTruthy();
    expect(card?.card_account_id).not.toBe(bankAccountId);

    const ledgerAccount = await db.first<Pick<db.DbAccount, 'name'>>(
      'SELECT name FROM accounts WHERE id = ?',
      [card?.card_account_id ?? null],
    );
    expect(ledgerAccount?.name).toBe('Cartão principal');

    const transferPayee = await db.first<Pick<db.DbPayee, 'transfer_acct'>>(
      'SELECT transfer_acct FROM payees WHERE transfer_acct = ?',
      [card?.card_account_id ?? null],
    );
    expect(transferPayee?.transfer_acct).toBe(card?.card_account_id);
  });

  it('updates and deletes a card without removing its ledger account', async () => {
    const bankAccountId = await accountsApp.handlers['account-create']({
      name: 'Banco',
    });
    const cardId = await app.handlers['credit-card-create']({
      name: 'Cartão principal',
      accountId: bankAccountId,
      limitAmount: 100000,
      closingDay: 10,
      dueDay: 20,
    });
    const [card] = await app.handlers['credit-cards-get']();

    await app.handlers['credit-card-update']({
      id: cardId,
      name: 'Cartão atualizado',
      institution: null,
      accountId: bankAccountId,
      limitAmount: 150000,
      closingDay: 15,
      dueDay: 25,
    });
    await app.handlers['credit-card-delete']({ id: cardId });

    const cards = await app.handlers['credit-cards-get']();
    const deletedCard = cards.find(({ id }) => id === cardId);
    expect(deletedCard).toMatchObject({
      name: 'Cartão atualizado',
      limit_amount: 150000,
      closing_day: 15,
      due_day: 25,
      tombstone: true,
      card_account_id: card.card_account_id,
    });
    expect(
      await db.first<Pick<db.DbAccount, 'id' | 'name'>>(
        'SELECT id, name FROM accounts WHERE id = ?',
        [card.card_account_id],
      ),
    ).toMatchObject({ id: card.card_account_id, name: 'Cartão atualizado' });
  });

  it('returns invoice balances with payments applied to the oldest invoice', async () => {
    const bankAccountId = await accountsApp.handlers['account-create']({
      name: 'Banco',
    });
    const cardId = await app.handlers['credit-card-create']({
      name: 'Cartão principal',
      accountId: bankAccountId,
      limitAmount: 100000,
      closingDay: 10,
      dueDay: 20,
    });
    const [card] = await app.handlers['credit-cards-get']();
    if (!card.card_account_id) {
      throw new Error('Expected the card ledger account to exist');
    }

    const bankTransferPayee = await db.first<Pick<db.DbPayee, 'id'>>(
      'SELECT id FROM payees WHERE transfer_acct = ?',
      [bankAccountId],
    );
    if (!bankTransferPayee) {
      throw new Error('Expected the bank transfer payee to exist');
    }

    await db.insertTransaction({
      account: card.card_account_id,
      amount: -10000,
      date: '2016-12-05',
    });
    await db.insertTransaction({
      account: card.card_account_id,
      amount: 5000,
      date: '2016-12-15',
      payee: bankTransferPayee.id,
    });
    await db.insertTransaction({
      account: card.card_account_id,
      amount: -3000,
      date: '2017-01-05',
    });

    const beforePayment = await app.handlers['credit-card-invoices-get']({
      asOf: '2016-12-10',
    });
    expect(
      beforePayment.find(invoice => invoice.card_id === cardId),
    ).toMatchObject({
      total_amount: 10000,
      paid_amount: 0,
      remaining_amount: 10000,
    });
    const projected = await app.handlers['credit-card-invoices-get']({
      asOf: '2017-01-31',
    });
    expect(
      projected.filter(invoice => invoice.remaining_amount > 0),
    ).toMatchObject([
      { due_date: '2016-12-20', remaining_amount: 5000 },
      { due_date: '2017-01-20', remaining_amount: 3000 },
    ]);

    const invoices = await app.handlers['credit-card-invoices-get']();
    expect(invoices.find(invoice => invoice.card_id === cardId)).toMatchObject({
      closing_date: '2016-12-10',
      total_amount: 10000,
      paid_amount: 5000,
      remaining_amount: 5000,
    });
  });

  it('rejects invalid billing days and unavailable payment accounts', async () => {
    const bankAccountId = await accountsApp.handlers['account-create']({
      name: 'Banco',
    });

    await expect(
      app.handlers['credit-card-create']({
        name: 'Cartão principal',
        accountId: bankAccountId,
        limitAmount: 100000,
        closingDay: 32,
        dueDay: 20,
      }),
    ).rejects.toThrow('closing day');
    await expect(
      app.handlers['credit-card-create']({
        name: 'Cartão principal',
        accountId: 'missing-account',
        limitAmount: 100000,
        closingDay: 10,
        dueDay: 20,
      }),
    ).rejects.toThrow('payment account');
  });

  it('rejects an invalid invoice snapshot date', async () => {
    await expect(
      app.handlers['credit-card-invoices-get']({ asOf: '2017-02-30' }),
    ).rejects.toThrow('Invalid invoice date');
  });

  it('adjusts the invoice with the difference, in both directions', async () => {
    const bankAccountId = await accountsApp.handlers['account-create']({
      name: 'Banco',
    });
    const cardId = await app.handlers['credit-card-create']({
      name: 'Cartão',
      accountId: bankAccountId,
      limitAmount: 100000,
      closingDay: 28,
      dueDay: 5,
    });
    const getInvoice = async () => {
      const invoices = await app.handlers['credit-card-invoices-get']();
      return invoices[invoices.length - 1];
    };
    const { closing_date: closingDate } = await getInvoice();
    const adjust = (amount: number) =>
      app.handlers['credit-card-invoice-adjust']({
        cardId,
        closingDate,
        amount,
      });

    await adjust(10054);
    expect(await adjust(10060)).toBe(6);
    expect((await getInvoice()).remaining_amount).toBe(10060);
    expect(await adjust(10000)).toBe(-60);
    expect((await getInvoice()).remaining_amount).toBe(10000);

    const rows = await db.all<{ amount: number; name: string }>(
      `SELECT t.amount, c.name FROM v_transactions t
       JOIN categories c ON c.id = t.category
       WHERE t.notes = 'Ajuste' ORDER BY t.sort_order`,
    );
    expect(rows.map(row => row.amount)).toEqual([-10054, -6, 60]);
    expect(rows.every(row => row.name === 'Ajuste')).toBe(true);
  });
});
