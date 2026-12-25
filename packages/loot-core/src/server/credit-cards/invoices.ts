import type { CreditCardEntity, CreditCardInvoice } from '#types/models';

export type CreditCardLedgerTransaction = {
  date: string;
  amount: number;
  isPayment: boolean;
  // A partial payment: what is left of the invoice goes to the next one.
  carriesOver?: boolean;
  // 'YYYY-MM' of the invoice chosen for a purchase, instead of its date's.
  invoiceMonth?: string | null;
  // False while a charge is only expected, such as a subscription not billed.
  isCleared?: boolean;
  // A purchase the user leaves out of expense totals.
  isHidden?: boolean;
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
  const dated = transactions.filter(transaction => transaction.date <= today);
  const eligibleTransactions = dated.filter(
    transaction => transaction.isCleared !== false,
  );
  const expected = dated.filter(
    transaction => transaction.isCleared === false && transaction.amount < 0,
  );
  const asOfParts = parseDate(today);
  const earliestRequiredDate = includeEmpty
    ? dateForMonth(asOfParts.year, asOfParts.month - 2, 1)
    : today;
  const firstDate = dated.reduce(
    (earliest, transaction) =>
      transaction.date < earliest ? transaction.date : earliest,
    earliestRequiredDate,
  );
  const getClosingDate = (transaction: CreditCardLedgerTransaction) =>
    transaction.invoiceMonth && !transaction.isPayment
      ? closingDateOnOrAfter(`${transaction.invoiceMonth}-01`, card.closing_day)
      : closingDateOnOrAfter(transaction.date, card.closing_day);
  const chosenDates = [...eligibleTransactions, ...expected].map(
    getClosingDate,
  );
  const projected = new Map<string, number>();
  for (const transaction of expected) {
    const closingDate = getClosingDate(transaction);
    projected.set(
      closingDate,
      (projected.get(closingDate) ?? 0) - transaction.amount,
    );
  }
  const currentClosingDate = closingDateOnOrAfter(today, card.closing_day);
  const firstClosingDate = chosenDates.reduce(
    (first, date) => (date < first ? date : first),
    closingDateOnOrAfter(firstDate, card.closing_day),
  );
  const lastClosingDate = chosenDates.reduce(
    (last, date) => (date > last ? date : last),
    currentClosingDate,
  );
  const hidden = new Map<string, number>();
  for (const transaction of eligibleTransactions) {
    if (transaction.isHidden && transaction.amount < 0) {
      const closingDate = getClosingDate(transaction);
      hidden.set(
        closingDate,
        (hidden.get(closingDate) ?? 0) - transaction.amount,
      );
    }
  }
  // Payments set up but not confirmed: they settle nothing yet, and projections
  // must not count their money twice.
  let scheduled = dated.reduce(
    (sum, transaction) =>
      transaction.isCleared === false &&
      transaction.isPayment &&
      transaction.amount > 0
        ? sum + transaction.amount
        : sum,
    0,
  );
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
    const closingDate = getClosingDate(transaction);
    const invoice = invoiceStates.find(
      item => item.closing_date === closingDate,
    );

    if (!invoice) {
      continue;
    }

    if (transaction.isPayment && transaction.amount > 0) {
      // The invoice this payment is settling: the oldest one still open.
      const paidIndex = invoiceStates.findIndex(
        item => getOpenAmount(item) > 0,
      );
      let payment = transaction.amount;

      for (const openInvoice of invoiceStates) {
        const applied = Math.min(
          Math.max(getOpenAmount(openInvoice), 0),
          payment,
        );
        openInvoice.paid_amount += applied;
        payment -= applied;
        if (payment === 0) break;
      }

      creditBalance += payment;

      const paid = invoiceStates[paidIndex];
      if (transaction.carriesOver && paid && getOpenAmount(paid) > 0) {
        const amount = getOpenAmount(paid);
        if (paidIndex === invoiceStates.length - 1) {
          const closingDate = nextClosingDate(
            paid.closing_date,
            card.closing_day,
          );
          invoiceStates.push({
            period_start: addDays(paid.closing_date, 1),
            closing_date: closingDate,
            due_date: dueDate(closingDate, card.due_day),
            total_amount: 0,
            paid_amount: 0,
          });
        }
        const next = invoiceStates[paidIndex + 1];
        paid.carried_out = (paid.carried_out ?? 0) + amount;
        next.carried_in = (next.carried_in ?? 0) + amount;
        next.total_amount += amount;
      }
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

      const owed = invoice.total_amount - (invoice.carried_out ?? 0);
      if (invoice.paid_amount > owed) {
        creditBalance += invoice.paid_amount - owed;
        invoice.paid_amount = owed;
      }
    }
  }

  const covered = new Map<string, number>();
  for (const invoice of invoiceStates) {
    const open =
      Math.max(0, getOpenAmount(invoice)) +
      (projected.get(invoice.closing_date) ?? 0);
    const amount = Math.min(open, scheduled);
    if (amount > 0) {
      covered.set(invoice.closing_date, amount);
      scheduled -= amount;
    }
  }

  return invoiceStates
    .filter(
      invoice =>
        includeEmpty ||
        invoice.closing_date === currentClosingDate ||
        invoice.total_amount > 0 ||
        invoice.paid_amount > 0 ||
        projected.has(invoice.closing_date),
    )
    .map(invoice => ({
      id: `${card.id}:${invoice.closing_date}`,
      card_id: card.id,
      period_start: invoice.period_start,
      closing_date: invoice.closing_date,
      due_date: invoice.due_date,
      total_amount: invoice.total_amount,
      paid_amount: invoice.paid_amount,
      remaining_amount: Math.max(0, getOpenAmount(invoice)),
      ...(invoice.carried_in && { carried_in: invoice.carried_in }),
      ...(invoice.carried_out && { carried_out: invoice.carried_out }),
      ...(projected.has(invoice.closing_date) && {
        projected_amount: projected.get(invoice.closing_date),
      }),
      ...(hidden.has(invoice.closing_date) && {
        excluded_amount: hidden.get(invoice.closing_date),
      }),
      ...(covered.has(invoice.closing_date) && {
        scheduled_amount: covered.get(invoice.closing_date),
      }),
    }));
}

function getOpenAmount(invoice: InvoiceState) {
  return (
    invoice.total_amount - invoice.paid_amount - (invoice.carried_out ?? 0)
  );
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
