import { calculateCreditCardInvoices } from './invoices';

const card = { id: 'card-1', closing_day: 10, due_day: 20 };

describe('calculateCreditCardInvoices', () => {
  it('calculates cycle dates and allocates payments to the oldest invoice', () => {
    const invoices = calculateCreditCardInvoices(
      card,
      [
        { date: '2026-01-05', amount: -10000, isPayment: false },
        { date: '2026-01-12', amount: -20000, isPayment: false },
        { date: '2026-01-15', amount: 15000, isPayment: true },
      ],
      '2026-02-15',
    );

    expect(invoices).toEqual([
      {
        id: 'card-1:2026-01-10',
        card_id: 'card-1',
        period_start: '2025-12-11',
        closing_date: '2026-01-10',
        due_date: '2026-01-20',
        total_amount: 10000,
        paid_amount: 10000,
        remaining_amount: 0,
      },
      {
        id: 'card-1:2026-02-10',
        card_id: 'card-1',
        period_start: '2026-01-11',
        closing_date: '2026-02-10',
        due_date: '2026-02-20',
        total_amount: 20000,
        paid_amount: 5000,
        remaining_amount: 15000,
      },
      {
        id: 'card-1:2026-03-10',
        card_id: 'card-1',
        period_start: '2026-02-11',
        closing_date: '2026-03-10',
        due_date: '2026-03-20',
        total_amount: 0,
        paid_amount: 0,
        remaining_amount: 0,
      },
    ]);
  });

  it('carries payment credit forward to later purchases', () => {
    const invoices = calculateCreditCardInvoices(
      card,
      [
        { date: '2026-01-05', amount: -10000, isPayment: false },
        { date: '2026-01-15', amount: 15000, isPayment: true },
        { date: '2026-01-20', amount: -4000, isPayment: false },
      ],
      '2026-02-15',
    );

    expect(invoices[1]).toMatchObject({
      total_amount: 4000,
      paid_amount: 4000,
      remaining_amount: 0,
    });
  });

  it('clamps closing and due days to the days in their months', () => {
    const invoices = calculateCreditCardInvoices(
      { ...card, closing_day: 31, due_day: 5 },
      [{ date: '2026-02-14', amount: -1000, isPayment: false }],
      '2026-02-25',
    );

    expect(invoices[0]).toMatchObject({
      closing_date: '2026-02-28',
      due_date: '2026-03-05',
      remaining_amount: 1000,
    });
  });

  it('can include an empty cycle for a future invoice month', () => {
    const invoices = calculateCreditCardInvoices(
      { ...card, closing_day: 31, due_day: 5 },
      [],
      '2026-03-31',
      { includeEmpty: true },
    );

    expect(invoices).toContainEqual(
      expect.objectContaining({
        period_start: '2026-02-01',
        closing_date: '2026-02-28',
        due_date: '2026-03-05',
      }),
    );
  });

  it('moves what is left of a partial payment to the next invoice', () => {
    const invoices = calculateCreditCardInvoices(
      card,
      [
        { date: '2026-01-05', amount: -10000, isPayment: false },
        {
          date: '2026-01-15',
          amount: 4000,
          isPayment: true,
          carriesOver: true,
        },
        { date: '2026-01-20', amount: -2000, isPayment: false },
      ],
      '2026-01-25',
    );

    expect(invoices[0]).toMatchObject({
      paid_amount: 4000,
      carried_out: 6000,
      remaining_amount: 0,
    });
    expect(invoices[1]).toMatchObject({
      total_amount: 8000,
      carried_in: 6000,
      remaining_amount: 8000,
    });
  });

  it('puts a purchase in the invoice chosen for it', () => {
    const invoices = calculateCreditCardInvoices(
      card,
      [
        { date: '2026-01-05', amount: -10000, isPayment: false },
        {
          date: '2026-01-05',
          amount: -3000,
          isPayment: false,
          invoiceMonth: '2026-03',
        },
      ],
      '2026-01-09',
    );

    expect(
      invoices.map(invoice => [
        invoice.closing_date.slice(0, 7),
        invoice.total_amount,
      ]),
    ).toEqual([
      ['2026-01', 10000],
      ['2026-03', 3000],
    ]);
  });

  it('keeps what is left on the same invoice after an advance payment', () => {
    const invoices = calculateCreditCardInvoices(
      card,
      [
        { date: '2026-01-05', amount: -10000, isPayment: false },
        { date: '2026-01-08', amount: 4000, isPayment: true },
      ],
      '2026-01-09',
    );

    expect(invoices[0]).toMatchObject({
      paid_amount: 4000,
      remaining_amount: 6000,
    });
  });
});

describe('unconfirmed charges', () => {
  it('stay out of the invoice and are reported as projected', () => {
    const invoices = calculateCreditCardInvoices(
      { id: 'card', closing_day: 10, due_day: 20 },
      [
        { date: '2026-03-02', amount: -5000, isPayment: false },
        {
          date: '2026-03-03',
          amount: -2990,
          isPayment: false,
          isCleared: false,
        },
      ],
      '2026-03-05',
    );

    expect(invoices).toMatchObject([
      { total_amount: 5000, remaining_amount: 5000, projected_amount: 2990 },
    ]);
  });
});

describe('purchases left out of totals', () => {
  it('stay in the invoice and are reported apart', () => {
    const invoices = calculateCreditCardInvoices(
      { id: 'card', closing_day: 10, due_day: 20 },
      [
        { date: '2026-03-02', amount: -5000, isPayment: false },
        {
          date: '2026-03-03',
          amount: -1000,
          isPayment: false,
          isHidden: true,
        },
      ],
      '2026-03-05',
    );

    expect(invoices).toMatchObject([
      { total_amount: 6000, remaining_amount: 6000, excluded_amount: 1000 },
    ]);
  });
});

describe('payments not confirmed yet', () => {
  it('leave the invoice open and report what they will cover', () => {
    const invoices = calculateCreditCardInvoices(
      { id: 'card', closing_day: 10, due_day: 20 },
      [
        { date: '2026-03-02', amount: -4000, isPayment: false },
        {
          date: '2026-03-04',
          amount: 1000,
          isPayment: true,
          isCleared: false,
        },
      ],
      '2026-03-05',
    );

    expect(invoices).toMatchObject([
      { remaining_amount: 4000, scheduled_amount: 1000 },
    ]);
  });
});
