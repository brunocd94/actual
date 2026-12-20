import type {
  CreditCardEntity,
  CreditCardInvoice,
  TransactionEntity,
} from '@actual-app/core/types/models';

export type MonthlyInvoiceGroup = {
  invoice: CreditCardInvoice;
  card: CreditCardEntity;
  transaction: TransactionEntity;
};

export function buildMonthlyInvoiceGroups(
  cards: CreditCardEntity[],
  invoices: CreditCardInvoice[],
  transactions: readonly TransactionEntity[],
  { includePaid = false }: { includePaid?: boolean } = {},
): MonthlyInvoiceGroup[] {
  return invoices.flatMap(invoice => {
    const card = cards.find(item => item.id === invoice.card_id);
    const amount = includePaid
      ? invoice.total_amount
      : invoice.remaining_amount;
    if (!card?.card_account_id || amount <= 0) {
      return [];
    }

    const purchases = transactions.filter(
      transaction =>
        transaction.account === card.card_account_id &&
        transaction.date >= invoice.period_start &&
        transaction.date <= invoice.closing_date &&
        !transaction.is_parent,
    );
    if (purchases.length === 0) {
      return [];
    }

    return [
      {
        invoice,
        card,
        transaction: {
          id: `invoice/${invoice.id}`,
          account: card.card_account_id,
          date: invoice.due_date,
          amount: -amount,
        },
      },
    ];
  });
}
