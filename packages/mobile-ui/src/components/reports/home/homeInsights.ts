import { isInInvoice } from '@myfinances/core/shared/credit-cards';

// What the balance has left once everything still to leave this month is paid.
export function getFreeToSpend(
  balance: number,
  items: ReadonlyArray<{ kind: string; amount: number }>,
) {
  let invoices = 0;
  let others = 0;
  for (const item of items) {
    if (item.amount < 0) {
      if (item.kind === 'invoice') {
        invoices -= item.amount;
      } else {
        others -= item.amount;
      }
    }
  }
  return { invoices, others, free: balance - invoices - others };
}

// The installments of invoices due after `month`, added up by due month.
export function getInstallmentsByMonth(
  installments: ReadonlyArray<{
    account: string;
    date: string;
    amount: number;
    invoice_month?: string | null;
  }>,
  cards: ReadonlyArray<{ id: string; card_account_id?: string | null }>,
  invoices: ReadonlyArray<{
    card_id: string;
    period_start: string;
    closing_date: string;
    due_date: string;
  }>,
  month: string,
) {
  const totals = new Map<string, number>();
  for (const installment of installments) {
    const card = cards.find(
      item => item.card_account_id === installment.account,
    );
    const invoice = invoices.find(
      item => item.card_id === card?.id && isInInvoice(installment, item),
    );
    const dueMonth = invoice?.due_date.slice(0, 7);
    if (dueMonth && dueMonth > month) {
      totals.set(dueMonth, (totals.get(dueMonth) ?? 0) - installment.amount);
    }
  }
  return [...totals.entries()]
    .map(([dueMonth, amount]) => ({ month: dueMonth, amount }))
    .sort((left, right) => left.month.localeCompare(right.month));
}
