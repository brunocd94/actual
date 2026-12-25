import { v4 as uuidv4 } from 'uuid';

import { app as accountsApp } from '#server/accounts/app';
import { createApp } from '#server/app';
import {
  ADJUSTMENT_NAME,
  getAdjustmentCategoryId,
} from '#server/budget/adjustment';
import * as db from '#server/db';
import { APIError } from '#server/errors';
import { mutator } from '#server/mutators';
import { batchMessages } from '#server/sync';
import { hasPartialPaymentTag } from '#shared/credit-cards';
import { currentDay } from '#shared/months';
import type {
  AccountEntity,
  CreditCardEntity,
  CreditCardInvoice,
} from '#types/models';

import { calculateCreditCardInvoices } from './invoices';

type CreditCardInput = {
  name: string;
  institution?: string | null;
  accountId: AccountEntity['id'];
  limitAmount: number;
  closingDay: number;
  dueDay: number;
  brand?: string | null;
  color?: string | null;
};

export type CreditCardHandlers = {
  'credit-cards-get': typeof getCreditCards;
  'credit-card-invoices-get': typeof getCreditCardInvoices;
  'credit-card-used-limits-get': typeof getCreditCardUsedLimits;
  'credit-card-create': typeof createCreditCard;
  'credit-card-update': typeof updateCreditCard;
  'credit-card-delete': typeof deleteCreditCard;
  'credit-card-invoice-adjust': typeof adjustCreditCardInvoice;
};

export const app = createApp<CreditCardHandlers>();

async function getCreditCards(): Promise<CreditCardEntity[]> {
  return db.selectWithSchema(
    'credit_cards',
    `SELECT * FROM credit_cards ORDER BY tombstone, name COLLATE NOCASE, id`,
    [],
  );
}

async function getCreditCardInvoices(
  options: { asOf?: string; includeEmpty?: boolean } = {},
): Promise<CreditCardInvoice[]> {
  const cards = (await getCreditCards()).filter(card => !card.tombstone);
  const asOf = options.asOf ?? currentDay();
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(asOf) ||
    Number.isNaN(Date.parse(asOf)) ||
    new Date(asOf).toISOString().slice(0, 10) !== asOf
  ) {
    throw APIError('Invalid invoice date');
  }
  const invoices = await Promise.all(
    cards.map(async card => {
      const transactions = card.card_account_id
        ? await db.all<{
            date: number;
            amount: number;
            transfer_acct: string | null;
            notes: string | null;
            invoice_month: string | null;
            cleared: 1 | 0;
            hide_from_totals: 1 | 0 | null;
          }>(
            `SELECT t.date, t.amount, t.notes, t.invoice_month, t.cleared,
                    t.hide_from_totals, p.transfer_acct
             FROM v_transactions_internal_alive t
             LEFT JOIN payees p ON p.id = t.payee
             WHERE t.account = ? AND t.is_parent = 0
             ORDER BY t.date, t.sort_order, t.id`,
            [card.card_account_id],
          )
        : [];

      return calculateCreditCardInvoices(
        card,
        transactions.map(transaction => ({
          date: db.fromDateRepr(transaction.date),
          amount: transaction.amount,
          isPayment:
            transaction.transfer_acct != null && transaction.amount > 0,
          carriesOver: hasPartialPaymentTag(transaction.notes),
          invoiceMonth: transaction.invoice_month,
          isCleared: transaction.cleared === 1,
          isHidden: transaction.hide_from_totals === 1,
        })),
        asOf,
        { includeEmpty: options.includeEmpty },
      );
    }),
  );

  return invoices.flat();
}

// How much of each limit is taken: every confirmed purchase not yet paid, those
// of later invoices included. Money paid in or refunded only counts once its
// date arrives.
export async function getCreditCardUsedLimits(): Promise<
  Record<CreditCardEntity['id'], number>
> {
  const rows = await db.all<{ id: string; balance: number }>(
    `SELECT c.id, COALESCE(SUM(t.amount), 0) AS balance
     FROM credit_cards c
     LEFT JOIN v_transactions_internal_alive t
       ON t.account = c.card_account_id
       AND t.is_parent = 0
       AND t.cleared = 1
       AND (t.amount < 0 OR t.date <= ?)
     WHERE c.tombstone = 0
     GROUP BY c.id`,
    [db.toDateRepr(currentDay())],
  );
  return Object.fromEntries(
    rows.map(row => [row.id, Math.max(0, -row.balance)]),
  );
}

async function validateInput(input: CreditCardInput) {
  const { name, accountId, limitAmount, closingDay, dueDay } = input;
  if (!name.trim()) {
    throw APIError('A credit card name is required');
  }
  if (!Number.isInteger(limitAmount) || limitAmount < 0) {
    throw APIError('The credit card limit must be a non-negative integer');
  }
  if (!Number.isInteger(closingDay) || closingDay < 1 || closingDay > 31) {
    throw APIError('The credit card closing day must be between 1 and 31');
  }
  if (!Number.isInteger(dueDay) || dueDay < 1 || dueDay > 31) {
    throw APIError('The credit card due day must be between 1 and 31');
  }

  const linkedAccount = await db.first<Pick<db.DbAccount, 'id'>>(
    'SELECT id FROM accounts WHERE id = ? AND tombstone = 0 AND closed = 0',
    [accountId],
  );
  if (!linkedAccount) {
    throw APIError('The linked payment account is unavailable');
  }
  const isCardLedgerAccount = await db.first<{ id: string }>(
    'SELECT id FROM credit_cards WHERE card_account_id = ? AND tombstone = 0',
    [accountId],
  );
  if (isCardLedgerAccount) {
    throw APIError('A credit card cannot pay its own invoice');
  }
}

async function createCreditCard(input: CreditCardInput) {
  await validateInput(input);

  const id = uuidv4();
  let cardAccountId: AccountEntity['id'] | undefined;

  await batchMessages(async () => {
    cardAccountId = await accountsApp.handlers['account-create']({
      name: input.name.trim(),
      offBudget: false,
    });
    await db.insertWithSchema('credit_cards', {
      id,
      name: input.name.trim(),
      institution: input.institution?.trim() || null,
      account_id: input.accountId,
      card_account_id: cardAccountId,
      limit_amount: input.limitAmount,
      closing_day: input.closingDay,
      due_day: input.dueDay,
      brand: input.brand?.trim() || null,
      color: input.color ?? null,
      tombstone: false,
    });
  });

  if (!cardAccountId) {
    throw new Error('The credit card account was not created');
  }

  return id;
}

async function updateCreditCard(
  input: CreditCardInput & Pick<CreditCardEntity, 'id'>,
) {
  await validateInput(input);
  const currentCard = await db.first<
    Pick<CreditCardEntity, 'id' | 'card_account_id'>
  >(
    'SELECT id, card_account_id FROM credit_cards WHERE id = ? AND tombstone = 0',
    [input.id],
  );
  if (!currentCard) {
    throw APIError('The credit card no longer exists');
  }

  await batchMessages(async () => {
    await db.updateWithSchema('credit_cards', {
      id: input.id,
      name: input.name.trim(),
      institution: input.institution?.trim() || null,
      account_id: input.accountId,
      limit_amount: input.limitAmount,
      closing_day: input.closingDay,
      due_day: input.dueDay,
      brand: input.brand?.trim() || null,
      color: input.color ?? null,
    });
    if (currentCard.card_account_id) {
      await db.update('accounts', {
        id: currentCard.card_account_id,
        name: input.name.trim(),
      });
    }
  });
}

async function deleteCreditCard({ id }: Pick<CreditCardEntity, 'id'>) {
  const card = await db.first<Pick<CreditCardEntity, 'id'>>(
    'SELECT id FROM credit_cards WHERE id = ? AND tombstone = 0',
    [id],
  );
  if (!card) {
    throw APIError('The credit card no longer exists');
  }

  await db.delete_('credit_cards', id);
}

// Records the difference between what the app adds up and what the bank
// charges: an expense when the invoice is higher, a credit when it is lower.
async function adjustCreditCardInvoice({
  cardId,
  closingDate,
  amount,
}: {
  cardId: CreditCardEntity['id'];
  closingDate: string;
  amount: number;
}) {
  if (!Number.isInteger(amount) || amount < 0) {
    throw APIError('The invoice amount must be a non-negative integer');
  }
  const card = (await getCreditCards()).find(
    item => item.id === cardId && !item.tombstone,
  );
  const invoice = (await getCreditCardInvoices({ includeEmpty: true })).find(
    item => item.card_id === cardId && item.closing_date === closingDate,
  );
  if (!card?.card_account_id || !invoice) {
    throw APIError('The invoice is not available');
  }

  const difference = amount - invoice.remaining_amount;
  if (difference === 0) {
    return 0;
  }

  const category = await getAdjustmentCategoryId();
  const today = currentDay();
  await db.insertTransaction({
    account: card.card_account_id,
    amount: -difference,
    category,
    notes: ADJUSTMENT_NAME,
    invoice_month: invoice.closing_date.slice(0, 7),
    // Never later than today.
    date: invoice.closing_date < today ? invoice.closing_date : today,
    cleared: true,
  });
  return difference;
}

app.method('credit-cards-get', getCreditCards);
app.method('credit-card-invoices-get', getCreditCardInvoices);
app.method('credit-card-used-limits-get', getCreditCardUsedLimits);
app.method('credit-card-create', mutator(createCreditCard));
app.method('credit-card-update', mutator(updateCreditCard));
app.method('credit-card-delete', mutator(deleteCreditCard));
app.method('credit-card-invoice-adjust', mutator(adjustCreditCardInvoice));
