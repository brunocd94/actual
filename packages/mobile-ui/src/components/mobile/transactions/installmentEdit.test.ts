import type { TransactionEntity } from '@myfinances/core/types/models';

import { applyInstallmentEdit } from './installmentEdit';

const card = { closing_day: 20, due_day: 28 };

function installment(
  current: number,
  date: string,
  extra: Partial<TransactionEntity> = {},
): TransactionEntity {
  return {
    id: `i${current}`,
    account: 'card',
    date,
    amount: -33333,
    notes: `TV [installment:g:${current}/3]`,
    ...extra,
  };
}

const siblings = [
  installment(1, '2026-01-10'),
  installment(2, '2026-02-20'),
  installment(3, '2026-03-20'),
];
const info = { groupId: 'g', current: 1, total: 3 };

describe('applyInstallmentEdit', () => {
  it('gives every installment the new installment amount', () => {
    const result = applyInstallmentEdit({
      siblings,
      original: siblings[0],
      edited: { ...siblings[0], amount: -40000 },
      info,
    });
    expect(result.map(item => item.amount)).toEqual([-40000, -40000, -40000]);
    expect(result.map(item => item.date)).toEqual(
      siblings.map(item => item.date),
    );
  });

  it('keeps one installment per month when the date changes', () => {
    const result = applyInstallmentEdit({
      siblings,
      original: siblings[0],
      edited: { ...siblings[0], date: '2026-01-25' },
      info,
      invoice: { card, month: '2026-02', isChosen: false },
    });
    expect(result.map(item => item.date)).toEqual([
      '2026-01-25',
      '2026-03-20',
      '2026-04-20',
    ]);
    // The dates alone put each one in the invoice after the previous.
    expect(result.slice(1).map(item => item.invoice_month)).toEqual([
      null,
      null,
    ]);
  });

  it('shifts the months of the others when there is no card', () => {
    const result = applyInstallmentEdit({
      siblings,
      original: siblings[1],
      edited: { ...siblings[1], date: '2026-03-31' },
      info: { ...info, current: 2 },
    });
    expect(result.map(item => item.date)).toEqual([
      '2026-03-31',
      '2026-02-28',
      '2026-04-30',
    ]);
  });
});
