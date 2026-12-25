import type { TransactionEntity } from '@myfinances/core/types/models';

export type BatchAction = 'account' | 'category' | 'status' | 'tag' | 'delete';

export function getMovableTransactions(
  transactions: readonly TransactionEntity[],
  action: BatchAction = 'account',
) {
  return transactions.filter(
    transaction =>
      !transaction.is_parent &&
      // Each part of a split has its own category; the rest acts on the whole.
      (action === 'category' || !transaction.is_child) &&
      !transaction.reconciled &&
      // Changing one side of a transfer would leave the two out of step.
      !transaction.transfer_id,
  );
}

// "Viagem 2026" becomes the tag "#Viagem2026".
export function toTag(text: string) {
  const name = text.replace(/[\s#]+/g, '');
  return name ? `#${name}` : '';
}

export function getBatchChanges(
  transactions: readonly TransactionEntity[],
  action: BatchAction,
  value: string,
) {
  if (action === 'delete') {
    return { deleted: transactions.map(({ id }) => ({ id })) };
  }

  return {
    updated: transactions.map(transaction => {
      const { id } = transaction;
      if (action === 'account') return { id, account: value };
      if (action === 'category') return { id, category: value };
      if (action === 'status') return { id, cleared: value === 'cleared' };

      const tag = toTag(value);
      const notes = transaction.notes ?? '';
      return {
        id,
        notes: notes.split(/\s+/).includes(tag)
          ? notes
          : `${notes} ${tag}`.trim(),
      };
    }),
  };
}
