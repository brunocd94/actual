import { isInInvoice } from '@myfinances/core/shared/credit-cards';
import type {
  CreditCardEntity,
  CreditCardInvoice,
  TransactionEntity,
} from '@myfinances/core/types/models';

export type MonthlyInvoiceGroup = {
  invoice: CreditCardInvoice;
  card: CreditCardEntity;
  transaction: TransactionEntity;
};

export function buildMonthlyInvoiceGroups(
  cards: CreditCardEntity[],
  invoices: CreditCardInvoice[],
  transactions: readonly TransactionEntity[],
  {
    includePaid = false,
    onlyListedPurchases = false,
    matchesSearch,
  }: {
    includePaid?: boolean;
    onlyListedPurchases?: boolean;
    matchesSearch?: (purchase: TransactionEntity) => boolean;
  } = {},
): MonthlyInvoiceGroup[] {
  return invoices.flatMap(invoice => {
    const card = cards.find(item => item.id === invoice.card_id);
    const owed = includePaid ? invoice.total_amount : invoice.remaining_amount;
    if (!card?.card_account_id || owed <= 0) {
      return [];
    }

    const purchases = transactions.filter(
      transaction =>
        transaction.account === card.card_account_id &&
        isInInvoice(transaction, invoice) &&
        !transaction.is_parent,
    );
    const listed = matchesSearch ? purchases.filter(matchesSearch) : purchases;
    // An invoice can owe only what a partial payment left from the last one.
    const isOnlyCarried =
      !!invoice.carried_in &&
      purchases.length === 0 &&
      !matchesSearch &&
      !onlyListedPurchases;
    if (listed.length === 0 && !isOnlyCarried) {
      return [];
    }

    // A filtered list shows only its own purchases. Payments settle the whole
    // invoice, so they cannot be split between them. Scheduled previews are
    // left out, as they are from the invoice totals.
    const amount =
      onlyListedPurchases || listed.length < purchases.length
        ? -listed
            .filter(transaction => !transaction.id.startsWith('preview/'))
            .reduce((total, transaction) => total + transaction.amount, 0)
        : owed;
    if (amount <= 0) {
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
