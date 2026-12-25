import {
  getDefaultInvoiceMonth,
  getInvoiceDates,
  getInvoiceMonthOptions,
  toStoredInvoiceMonth,
} from './invoiceMonth';

const card = { closing_day: 22, due_day: 13 };

describe('invoice month of a card purchase', () => {
  it('defaults to the open invoice, even for an earlier date', () => {
    expect(getDefaultInvoiceMonth('2026-11-02', card, '2026-12-10')).toBe(
      '2026-12',
    );
    expect(getDefaultInvoiceMonth('2026-12-25', card, '2026-12-25')).toBe(
      '2027-01',
    );
    expect(getDefaultInvoiceMonth('2027-03-01', card, '2026-12-10')).toBe(
      '2027-03',
    );
  });

  it('is stored only when it differs from the one of the date', () => {
    expect(toStoredInvoiceMonth('2026-12', '2026-12-10', card)).toBeNull();
    expect(toStoredInvoiceMonth('2027-01', '2026-12-10', card)).toBe('2027-01');
  });

  it('offers recent and coming invoices', () => {
    const options = getInvoiceMonthOptions(
      '2027-01',
      card,
      '2026-12-10',
      '2026-12-10',
    );
    expect(options[0]).toBe('2026-10');
    expect(options.at(-1)).toBe('2028-01');
    expect(getInvoiceDates('2027-01', card)).toEqual({
      closingDate: '2027-01-22',
      dueDate: '2027-02-13',
    });
  });
});
