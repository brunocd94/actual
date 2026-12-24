import type { ObjectExpression } from '@myfinances/core/shared/query';
import type { TransactionEntity } from '@myfinances/core/types/models';

export type TransactionTypeFilter = 'income' | 'expense' | 'transfer';

export function getTransactionTypeFilter(value: string | null) {
  return value === 'income' || value === 'expense' || value === 'transfer'
    ? value
    : null;
}

export function getTransactionTypeQuery(
  type: TransactionTypeFilter | null,
): ObjectExpression {
  if (type === 'transfer') return { transfer_id: { $ne: null } };
  if (type === 'income') {
    return { transfer_id: null, amount: { $gt: 0 } };
  }
  if (type === 'expense') {
    return { transfer_id: null, amount: { $lt: 0 } };
  }
  return {};
}

export function matchesTransactionType(
  transaction: TransactionEntity,
  type: TransactionTypeFilter | null,
  isTransfer = !!transaction.transfer_id,
) {
  if (type === 'transfer') return isTransfer;
  if (type === 'income') return !isTransfer && transaction.amount > 0;
  if (type === 'expense') return !isTransfer && transaction.amount < 0;
  return true;
}
