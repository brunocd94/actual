import type { TransactionEntity } from '@actual-app/core/types/models';

/**
 * Entries that could explain why an account differs from the bank by
 * `difference` (bank minus app): an entry too many, or one still unconfirmed.
 */
export function findDifferenceCandidates(
  transactions: readonly TransactionEntity[],
  accountId: string,
  difference: number,
) {
  if (difference === 0) {
    return [];
  }
  return transactions
    .filter(
      item =>
        item.account === accountId &&
        !item.is_child &&
        (item.amount === -difference ||
          (!item.cleared && item.amount === difference)),
    )
    .sort((left, right) => right.date.localeCompare(left.date))
    .slice(0, 5);
}
