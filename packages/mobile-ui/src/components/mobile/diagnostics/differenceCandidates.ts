import type { TransactionEntity } from '@myfinances/core/types/models';

/**
 * Entries that could explain why the app differs from the bank by `difference`
 * (bank minus app): an entry too many, or one still unconfirmed.
 */
export function findDifferenceCandidates(
  transactions: readonly TransactionEntity[],
  accountIds: ReadonlySet<string>,
  difference: number,
) {
  if (difference === 0) {
    return [];
  }
  return transactions
    .filter(
      item =>
        accountIds.has(item.account) &&
        !item.is_child &&
        (item.amount === -difference ||
          (!item.cleared && item.amount === difference)),
    )
    .sort((left, right) => right.date.localeCompare(left.date))
    .slice(0, 5);
}
