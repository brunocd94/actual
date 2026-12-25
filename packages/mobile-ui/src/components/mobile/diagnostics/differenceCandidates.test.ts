import type { TransactionEntity } from '@myfinances/core/types/models';
import { describe, expect, it } from 'vitest';

import { findDifferenceCandidates } from './differenceCandidates';

const transactions = [
  { id: 'extra', account: 'a', date: '2026-01-02', amount: -500 },
  { id: 'other', account: 'b', date: '2026-01-03', amount: -500 },
  { id: 'left-out', account: 'card', date: '2026-01-04', amount: -500 },
].map(item => ({ cleared: true, ...item })) as TransactionEntity[];

describe('findDifferenceCandidates', () => {
  it('looks across every counted account', () => {
    expect(
      findDifferenceCandidates(transactions, new Set(['a', 'b']), 500).map(
        item => item.id,
      ),
    ).toEqual(['other', 'extra']);
  });
});
