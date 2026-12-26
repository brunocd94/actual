import { q } from '@myfinances/core/shared/query';

import { parseInstallmentInfo } from '#components/mobile/transactions/installments';
import { useQuery } from '#hooks/useQuery';

// Each installment is dated in the invoice it falls in; the purchase was made
// on the date of the first one. Returns that date by transaction id.
export function usePurchaseDates(
  accountId: string,
  transactions: readonly { id: string; notes?: string | null }[],
) {
  const { data: firsts } = useQuery<{ date: string; notes: string }>(
    () =>
      q('transactions')
        .filter({
          account: accountId,
          notes: { $like: '%[installment:%:1/%' },
        })
        .select(['date', 'notes']),
    [accountId],
  );
  const byGroup = new Map(
    (firsts ?? []).flatMap(first => {
      const info = parseInstallmentInfo(first.notes);
      return info ? [[info.groupId, first.date] as const] : [];
    }),
  );

  return new Map(
    transactions.flatMap(transaction => {
      const info = parseInstallmentInfo(transaction.notes);
      const date = info && byGroup.get(info.groupId);
      return date ? [[transaction.id, date] as const] : [];
    }),
  );
}
