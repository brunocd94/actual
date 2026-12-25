import { useCallback } from 'react';

import { isPreviewId } from '@myfinances/core/shared/transactions';
import type { TransactionEntity } from '@myfinances/core/types/models';

import { useNavigate } from '#hooks/useNavigate';

export function useOpenMobileTransaction() {
  const navigate = useNavigate();

  return useCallback(
    (transaction: TransactionEntity) => {
      // A preview is a fixed entry not posted yet: confirming it is saving it.
      void navigate(
        isPreviewId(transaction.id)
          ? `/fixed/${transaction.schedule}/confirm`
          : `/transactions/${transaction.parent_id || transaction.id}`,
      );
    },
    [navigate],
  );
}
