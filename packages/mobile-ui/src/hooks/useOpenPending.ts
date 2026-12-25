import * as monthUtils from '@myfinances/core/shared/months';

import { useCreditCardInvoices, useCreditCards } from '#credit-cards';
import { getPurchaseInvoicePath } from '#util/invoicePath';

import { useNavigate } from './useNavigate';

export type PendingTarget = {
  account?: string | null;
  date: string;
  invoiceMonth?: string | null;
  // One of the two: a transaction waiting, or a fixed entry not posted yet.
  transactionId?: string;
  scheduleId?: string;
};

// What waits for confirmation opens where it can be confirmed: what is on a
// card opens that invoice, the rest opens the entry itself.
export function useOpenPending() {
  const navigate = useNavigate();
  const { data: cards = [] } = useCreditCards();
  const { data: invoices = [] } = useCreditCardInvoices(
    monthUtils.lastDayOfMonth(
      monthUtils.addMonths(monthUtils.currentMonth(), 3),
    ),
  );

  return (target: PendingTarget) => {
    const card = cards.find(
      item => !item.tombstone && item.card_account_id === target.account,
    );
    if (card) {
      void navigate(getPurchaseInvoicePath(card, target, invoices));
    } else if (target.transactionId) {
      void navigate(`/transactions/${target.transactionId}`);
    } else {
      void navigate(`/fixed/${target.scheduleId}/confirm`);
    }
  };
}
