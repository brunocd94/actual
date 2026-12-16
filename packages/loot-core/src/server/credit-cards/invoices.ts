import type { CreditCardEntity, CreditCardInvoice } from '#types/models';

export type CreditCardLedgerTransaction = {
  date: string;
  amount: number;
  isPayment: boolean;
};

type InvoiceState = Omit<
  CreditCardInvoice,
  'id' | 'card_id' | 'remaining_amount'
>;

export function calculateCreditCardInvoices(
  card: Pick<CreditCardEntity, 'id' | 'closing_day' | 'due_day'>,
  transactions: CreditCardLedgerTransaction[],
  today: string,
  { includeEmpty = false }: { includeEmpty?: boolean } = {},
): CreditCardInvoice[] {
  const eligibleTransactions = transactions.filter(
    transaction => transaction.date <= today,
  );
  const asOfParts = parseDate(today);
  const earliestRequiredDate = includeEmpty
    ? dateForMonth(asOfParts.year, asOfParts.month - 2, 1)
    : today;
  const firstDate = eligibleTransactions.reduce(
    (earliest, transaction) =>
      transaction.date < earliest ? transaction.date : earliest,
    earliestRequiredDate,
  );
  const firstClosingDate = closingDateOnOrAfter(firstDate, card.closing_day);
  const lastClosingDate = closingDateOnOrAfter(today, card.closing_day);
  const invoiceStates: InvoiceState[] = [];

  for (
    let closingDate = firstClosingDate;
    closingDate <= lastClosingDate;
    closingDate = nextClosingDate(closingDate, card.closing_day)
  ) {
    const previousClosingDate = previousMonthClosingDate(
      closingDate,
      card.closing_day,
    );
    invoiceStates.push({
      period_start: addDays(previousClosingDate, 1),
      closing_date: closingDate,
      due_date: dueDate(closingDate, card.due_day),
      total_amount: 0,
      paid_amount: 0,
    });
  }

  const orderedTransactions = [...eligibleTransactions].sort(
    (left, right) =>
      left.date.localeCompare(right.date) ||
      Number(left.isPayment) - Number(right.isPayment),
  );
  let creditBalance = 0;

  for (const transaction of orderedTransactions) {
    const invoice = invoiceStates.find(
      item =>
        transaction.date >= item.period_start &&
        transaction.date <= item.closing_date,
    );

    if (!invoice) {
      continue;
    }

    if (transaction.isPayment && transaction.amount > 0) {
      let payment = transaction.amount;

      for (const openInvoice of invoiceStates) {
        const remaining = openInvoice.total_amount - openInvoice.paid_amount;
        const applied = Math.min(Math.max(remaining, 0), payment);
        openInvoice.paid_amount += applied;
        payment -= applied;
        if (payment === 0) break;
      }

      creditBalance += payment;
    } else if (transaction.amount < 0) {
      const charge = -transaction.amount;
      invoice.total_amount += charge;
      const appliedCredit = Math.min(creditBalance, charge);
      invoice.paid_amount += appliedCredit;
      creditBalance -= appliedCredit;
    } else if (transaction.amount > 0) {
      const refund = transaction.amount;
      const appliedRefund = Math.min(invoice.total_amount, refund);
      invoice.total_amount -= appliedRefund;
      creditBalance += refund - appliedRefund;

      if (invoice.paid_amount > invoice.total_amount) {
        creditBalance += invoice.paid_amount - invoice.total_amount;
        invoice.paid_amount = invoice.total_amount;
      }
    }
  }

  return invoiceStates
    .filter(
      (invoice, index) =>
        includeEmpty ||
        index === invoiceStates.length - 1 ||
        invoice.total_amount > 0 ||
        invoice.paid_amount > 0,
    )
    .map(invoice => ({
      id: `${card.id}:${invoice.closing_date}`,
      card_id: card.id,
      period_start: invoice.period_start,
      closing_date: invoice.closing_date,
      due_date: invoice.due_date,
      total_amount: invoice.total_amount,
      paid_amount: invoice.paid_amount,
      remaining_amount: Math.max(0, invoice.total_amount - invoice.paid_amount),
    }));
}

function closingDateOnOrAfter(date: string, closingDay: number) {
  const parts = parseDate(date);
  const closingDate = dateForMonth(parts.year, parts.month, closingDay);
  if (closingDate >= date) {
    return closingDate;
  }
  return dateForMonth(parts.year, parts.month + 1, closingDay);
}

function nextClosingDate(closingDate: string, closingDay: number) {
  const parts = parseDate(closingDate);
  return dateForMonth(parts.year, parts.month + 1, closingDay);
}

function previousMonthClosingDate(closingDate: string, closingDay: number) {
  const parts = parseDate(closingDate);
  return dateForMonth(parts.year, parts.month - 1, closingDay);
}

function dateForMonth(year: number, month: number, day: number) {
  const monthIndex = year * 12 + month - 1;
  const normalizedYear = Math.floor(monthIndex / 12);
  const normalizedMonth = (((monthIndex % 12) + 12) % 12) + 1;
  const lastDay = new Date(
    Date.UTC(normalizedYear, normalizedMonth, 0),
  ).getUTCDate();
  const normalizedDay = Math.min(day, lastDay);

  return `${String(normalizedYear).padStart(4, '0')}-${String(
    normalizedMonth,
  ).padStart(2, '0')}-${String(normalizedDay).padStart(2, '0')}`;
}

function addDays(date: string, amount: number) {
  const { year, month, day } = parseDate(date);
  const result = new Date(Date.UTC(year, month - 1, day + amount));
  return `${String(result.getUTCFullYear()).padStart(4, '0')}-${String(
    result.getUTCMonth() + 1,
  ).padStart(2, '0')}-${String(result.getUTCDate()).padStart(2, '0')}`;
}

function dueDate(closingDate: string, dueDay: number) {
  const { year, month } = parseDate(closingDate);
  const sameMonthDueDate = dateForMonth(year, month, dueDay);
  if (sameMonthDueDate > closingDate) {
    return sameMonthDueDate;
  }
  return dateForMonth(year, month + 1, dueDay);
}

function parseDate(date: string) {
  const [year, month, day] = date.split('-').map(Number);
  return { year, month, day };
}
