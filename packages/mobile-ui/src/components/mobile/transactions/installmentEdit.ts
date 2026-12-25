import * as monthUtils from '@myfinances/core/shared/months';
import type { TransactionEntity } from '@myfinances/core/types/models';

import {
  addInstallmentMarker,
  getInstallmentScheduleDates,
  parseInstallmentInfo,
  stripInstallmentMetadata,
} from './installments';
import type { InstallmentInfo } from './installments';
import { toStoredInvoiceMonth } from './invoiceMonth';

// Keeps the day, or takes the last one of a shorter month.
function shiftByMonths(date: string, months: number) {
  const month = monthUtils.addMonths(date.slice(0, 7), months);
  const lastDay = monthUtils.lastDayOfMonth(month);
  const shifted = `${month}-${date.slice(8, 10)}`;
  return shifted > lastDay ? lastDay : shifted;
}

// Carries what was changed in one installment over to the others. The amount
// typed is the one of an installment, and each keeps its own month.
export function applyInstallmentEdit({
  siblings,
  edited,
  original,
  info,
  invoice,
}: {
  siblings: readonly TransactionEntity[];
  edited: TransactionEntity;
  original: TransactionEntity | null;
  info: InstallmentInfo;
  // Set for a card purchase; `isChosen` when the user picked the invoice.
  invoice?: {
    card: { closing_day: number; due_day: number };
    month: string;
    isChosen: boolean;
  };
}): TransactionEntity[] {
  const hasChanged = (field: keyof TransactionEntity) =>
    !original || edited[field] !== original[field];
  const isMoved = !!original && edited.date !== original.date;
  const newDates =
    isMoved && invoice
      ? getInstallmentScheduleDates(
          shiftByMonths(edited.date, 1 - info.current),
          invoice.card.closing_day,
          info.total,
        )
      : null;

  const updated = siblings
    .filter(sibling => sibling.id !== edited.id)
    .map(sibling => {
      const siblingInfo = parseInstallmentInfo(sibling.notes);
      if (!siblingInfo) {
        return sibling;
      }
      const offset = siblingInfo.current - info.current;
      const next = { ...sibling };
      if (isMoved) {
        next.date =
          newDates?.[siblingInfo.current - 1] ??
          shiftByMonths(edited.date, offset);
      }
      // One invoice apart, like the dates.
      if (invoice && (invoice.isChosen || isMoved)) {
        next.invoice_month = toStoredInvoiceMonth(
          monthUtils.addMonths(invoice.month, offset),
          next.date,
          invoice.card,
        );
      }
      if (hasChanged('account')) {
        next.account = edited.account;
      }
      if (hasChanged('category')) {
        next.category = edited.category;
      }
      if (hasChanged('payee')) {
        next.payee = edited.payee;
      }
      if (hasChanged('cleared')) {
        next.cleared = edited.cleared;
      }
      if (hasChanged('hide_from_totals')) {
        next.hide_from_totals = edited.hide_from_totals;
      }
      if (hasChanged('reconciled')) {
        next.reconciled = edited.reconciled;
      }
      if (hasChanged('amount')) {
        next.amount = edited.amount;
      }
      if (hasChanged('notes')) {
        next.notes = addInstallmentMarker(
          stripInstallmentMetadata(edited.notes),
          siblingInfo.groupId,
          siblingInfo.current,
          siblingInfo.total,
        );
      }
      return next;
    });

  return [edited, ...updated];
}
