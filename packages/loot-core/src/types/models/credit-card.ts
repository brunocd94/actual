import type { AccountEntity } from './account';

export type CreditCardEntity = {
  id: string;
  name: string;
  institution: string | null;
  account_id: AccountEntity['id'] | null;
  card_account_id: AccountEntity['id'] | null;
  limit_amount: number;
  closing_day: number;
  due_day: number;
  brand?: string | null;
  color: string | null;
  tombstone: boolean;
};

export type CreditCardInvoice = {
  id: string;
  card_id: CreditCardEntity['id'];
  period_start: string;
  closing_date: string;
  due_date: string;
  total_amount: number;
  paid_amount: number;
  remaining_amount: number;
  // Left over from the previous invoice by a partial payment, and already part
  // of `total_amount`.
  carried_in?: number;
  // Left for the next invoice by a partial payment.
  carried_out?: number;
  // Charges expected but not confirmed yet, outside `total_amount`.
  projected_amount?: number;
  // Purchases the user leaves out of expense totals, inside `total_amount`.
  excluded_amount?: number;
  // Covered by payments that are set up but not confirmed yet.
  scheduled_amount?: number;
};
