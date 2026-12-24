import { getCountedCardIds, getDueInvoiceAmount } from './monthExpenses';

const invoices = [
  { card_id: 'card', due_date: '2026-01-10', remaining_amount: 100 },
  { card_id: 'card', due_date: '2026-02-10', remaining_amount: 200 },
  { card_id: 'card', due_date: '2026-03-10', remaining_amount: 400 },
  { card_id: 'other', due_date: '2026-02-10', remaining_amount: 800 },
];
const cardIds = new Set(['card']);

describe('getDueInvoiceAmount', () => {
  it('adds earlier unpaid invoices only in the current month', () => {
    expect(getDueInvoiceAmount(invoices, cardIds, '2026-02', '2026-02')).toBe(
      300,
    );
    expect(getDueInvoiceAmount(invoices, cardIds, '2026-02', '2026-03')).toBe(
      200,
    );
  });

  it('leaves out later invoices and cards that are not counted', () => {
    expect(getDueInvoiceAmount(invoices, cardIds, '2026-01', '2026-03')).toBe(
      100,
    );
  });
});

describe('getCountedCardIds', () => {
  it('skips cards paid from an account outside the budget', () => {
    expect(
      getCountedCardIds(
        [
          { id: 'card', account_id: 'bank' },
          { id: 'other', account_id: 'savings' },
        ],
        [
          { id: 'bank', offbudget: 0 },
          { id: 'savings', offbudget: 1 },
        ],
      ),
    ).toEqual(cardIds);
  });
});
