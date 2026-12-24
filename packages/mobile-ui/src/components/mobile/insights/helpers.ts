import type { TransactionEntity } from '@myfinances/core/types/models';

export function suggestCategoryFromHistory(
  payeeId: string | null | undefined,
  notes: string,
  transactions: readonly TransactionEntity[],
) {
  const normalizedNotes = notes.trim().toLowerCase();
  const candidates = transactions.filter(transaction => {
    if (payeeId && transaction.payee === payeeId) {
      return true;
    }
    return (
      normalizedNotes.length >= 3 &&
      (transaction.notes ?? '').toLowerCase().includes(normalizedNotes)
    );
  });
  const counts = new Map<string, number>();
  for (const transaction of candidates) {
    if (transaction.category) {
      counts.set(
        transaction.category,
        (counts.get(transaction.category) ?? 0) + 1,
      );
    }
  }
  return [...counts.entries()].sort(
    (left, right) => right[1] - left[1],
  )[0]?.[0];
}

export function suggestPayeeFromNotes(
  notes: string,
  payees: readonly { id: string; name: string }[],
) {
  const normalized = notes.trim().toLowerCase();
  if (!normalized) {
    return null;
  }
  return (
    payees.find(payee => normalized.includes(payee.name.toLowerCase()))?.id ??
    null
  );
}
