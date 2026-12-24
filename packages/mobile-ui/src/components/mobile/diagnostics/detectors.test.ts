import type {
  AccountEntity,
  CategoryEntity,
  PayeeEntity,
  TransactionEntity,
} from '@actual-app/core/types/models';
import { describe, expect, it } from 'vitest';

import { findInconsistencies, textSimilarity } from './detectors';
import type { DiagnosticsData } from './detectors';

const accounts = [
  { id: 'bank', name: 'Banco', offbudget: 0, closed: 0 },
  { id: 'wallet', name: 'Carteira', offbudget: 0, closed: 0 },
] as AccountEntity[];

const payees = [
  { id: 'market', name: 'Mercado Central' },
  { id: 'to-wallet', name: '', transfer_acct: 'wallet' },
] as PayeeEntity[];

let nextId = 0;
function tx(values: Partial<TransactionEntity>): TransactionEntity {
  return {
    id: `t${nextId++}`,
    account: 'bank',
    date: '2026-12-10',
    amount: -1000,
    category: 'food',
    ...values,
  };
}

function find(
  transactions: TransactionEntity[],
  extra: Partial<DiagnosticsData> = {},
) {
  return findInconsistencies({
    transactions: [
      // Enough money that no account is negative unless a test says so.
      tx({ account: 'bank', date: '2026-01-01', amount: 1_000_000 }),
      ...transactions,
    ],
    accounts,
    payees,
    categories: [{ id: 'food', name: 'Comida' } as CategoryEntity],
    schedules: [],
    cards: [],
    invoices: [],
    today: '2026-12-24',
    formatAmount: String,
    formatDate: date => date,
    ...extra,
  });
}

function ids(findings: ReturnType<typeof find>) {
  return findings.map(finding => finding.id.split(':')[0]);
}

describe('findInconsistencies', () => {
  it('reports nothing for ordinary entries', () => {
    expect(
      find([
        tx({ payee: 'market' }),
        tx({ payee: 'market', date: '2026-12-17' }),
      ]),
    ).toEqual([]);
  });

  it('flags a split that does not add up', () => {
    const parent = tx({ is_parent: true, category: undefined });
    expect(
      ids(
        find([
          parent,
          tx({ is_child: true, parent_id: parent.id, amount: -400 }),
        ]),
      ),
    ).toEqual(['split']);
  });

  it('tells identical entries from similar ones', () => {
    const identical = find([tx({ payee: 'market' }), tx({ payee: 'market' })]);
    expect(identical).toMatchObject([
      { group: 'duplicates', severity: 'high' },
    ]);

    const similar = find([
      tx({ notes: 'Padaria do João' }),
      tx({ notes: 'padaria joao', date: '2026-12-12' }),
    ]);
    expect(similar).toMatchObject([
      { group: 'duplicates', severity: 'medium' },
    ]);
  });

  it('keeps entries apart when far in time or told apart by the bank', () => {
    expect(find([tx({}), tx({ date: '2026-12-20' })])).toEqual([]);
    expect(find([tx({ imported_id: 'a' }), tx({ imported_id: 'b' })])).toEqual(
      [],
    );
  });

  it('checks both sides of a transfer', () => {
    const out = tx({ id: 'out', transfer_id: 'in', category: undefined });
    const into = tx({
      id: 'in',
      account: 'wallet',
      amount: 900,
      transfer_id: 'out',
      category: undefined,
    });
    expect(find([out, into])).toMatchObject([
      { title: expect.any(String), transactionIds: ['out', 'in'] },
    ]);
    expect(ids(find([out]))).toEqual(['broken']);
    expect(
      ids(find([tx({ payee: 'to-wallet', category: undefined })])),
    ).toEqual(['unlinked']);
  });

  it('suggests an unlinked transfer', () => {
    expect(
      ids(
        find([
          tx({ category: undefined }),
          tx({ account: 'wallet', amount: 1000, category: undefined }),
        ]),
      ),
    ).toContain('maybe-transfer');
  });

  it('flags balances, unusual amounts and suspicious dates', () => {
    expect(ids(find([tx({ account: 'wallet' })]))).toEqual(['negative']);

    const usual = ['01', '02', '03'].map(month =>
      tx({ payee: 'market', date: `2026-${month}-10` }),
    );
    expect(
      ids(find([...usual, tx({ payee: 'market', amount: -90_000 })])),
    ).toEqual(['unusual']);

    expect(ids(find([tx({ date: '2126-12-10' })]))).toEqual(['date']);

    // Without a payee, the category tells what is usual.
    const food = ['01', '02', '03'].map(month =>
      tx({ date: `2026-${month}-10` }),
    );
    expect(ids(find([...food, tx({ amount: -90_000 })]))).toEqual(['unusual']);
  });
});

describe('textSimilarity', () => {
  it('ignores accents and case', () => {
    expect(textSimilarity('Café São', 'cafe sao')).toBe(1);
    expect(textSimilarity('Mercado', 'Farmácia')).toBeLessThan(0.3);
  });
});
