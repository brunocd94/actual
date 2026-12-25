import { useTranslation } from 'react-i18next';

import * as monthUtils from '@myfinances/core/shared/months';
import type { TransactionEntity } from '@myfinances/core/types/models';

import { useCreditCardInvoices, useCreditCards } from '#credit-cards';

// What this account still has to pay on its cards, as rows for its list.
export function useProjectedInvoices(accountId: string) {
  const { t } = useTranslation();
  const { data: cards = [] } = useCreditCards();
  const { data: invoices = [] } = useCreditCardInvoices(
    monthUtils.currentDay(),
  );
  const open = invoices.flatMap(invoice => {
    const card = cards.find(item => item.id === invoice.card_id);
    const amount =
      invoice.remaining_amount +
      (invoice.projected_amount ?? 0) -
      (invoice.scheduled_amount ?? 0);
    return card?.account_id === accountId && amount > 0
      ? [{ card, invoice, amount }]
      : [];
  });
  const id = (invoiceId: string) => `projected-invoice:${invoiceId}`;

  return {
    rows: open.map(
      ({ invoice, amount }) =>
        ({
          id: id(invoice.id),
          account: accountId,
          date: invoice.due_date,
          amount: -amount,
          cleared: false,
        }) satisfies TransactionEntity,
    ),
    names: new Map(
      open.map(({ card, invoice }) => [
        id(invoice.id),
        t('Fatura {{name}}', { name: card.name }),
      ]),
    ),
    // The card's list, narrowed to the invoice of the row.
    getPath(rowId: string) {
      const item = open.find(entry => id(entry.invoice.id) === rowId);
      if (!item) {
        return null;
      }
      const query = new URLSearchParams({
        invoiceStart: item.invoice.period_start,
        invoiceEnd: item.invoice.closing_date,
        invoiceDue: item.invoice.due_date,
      });
      return `/accounts/${item.card.card_account_id}?${query.toString()}`;
    },
  };
}
