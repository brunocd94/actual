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
    return {
      transfer_id: null,
      starting_balance_flag: false,
      amount: { $gt: 0 },
    };
  }
  if (type === 'expense') {
    return {
      transfer_id: null,
      starting_balance_flag: false,
      amount: { $lt: 0 },
    };
  }
  return {};
}

export function matchesTransactionType(
  transaction: TransactionEntity,
  type: TransactionTypeFilter | null,
  isTransfer = !!transaction.transfer_id,
) {
  if (type === 'transfer') return isTransfer;
  if (!type) return true;
  if (isTransfer || transaction.starting_balance_flag) return false;
  return type === 'income' ? transaction.amount > 0 : transaction.amount < 0;
}
