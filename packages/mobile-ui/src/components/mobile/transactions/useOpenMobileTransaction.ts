import { useCallback } from 'react';

import { send } from '@myfinances/core/platform/client/connection';
import { isPreviewId } from '@myfinances/core/shared/transactions';
import type { TransactionEntity } from '@myfinances/core/types/models';

import { useNavigate } from '#hooks/useNavigate';
import { collapseModals, pushModal } from '#modals/modalsSlice';
import { useDispatch } from '#redux';

export function useOpenMobileTransaction() {
  const dispatch = useDispatch();
  const navigate = useNavigate();

  return useCallback(
    (transaction: TransactionEntity) => {
      if (!isPreviewId(transaction.id)) {
        void navigate(
          `/transactions/${transaction.parent_id || transaction.id}`,
        );
      } else {
        dispatch(
          pushModal({
            modal: {
              name: 'scheduled-transaction-menu',
              options: {
                transactionId: transaction.schedule
                  ? `preview/${transaction.schedule}/${transaction.date}`
                  : transaction.id,
                onPost: async (transactionId, today = false) => {
                  const parts = transactionId.split('/');
                  await send('schedule/post-transaction', {
                    id: parts[1],
                    today,
                    confirm: true,
                  });
                  dispatch(
                    collapseModals({
                      rootModalName: 'scheduled-transaction-menu',
                    }),
                  );
                },
                onSkip: async transactionId => {
                  const parts = transactionId.split('/');
                  await send('schedule/skip-next-date', { id: parts[1] });
                  dispatch(
                    collapseModals({
                      rootModalName: 'scheduled-transaction-menu',
                    }),
                  );
                },
                onComplete: async transactionId => {
                  const parts = transactionId.split('/');
                  await send('schedule/update', {
                    schedule: { id: parts[1], completed: true },
                  });
                  dispatch(
                    collapseModals({
                      rootModalName: 'scheduled-transaction-menu',
                    }),
                  );
                },
              },
            },
          }),
        );
      }
    },
    [dispatch, navigate],
  );
}
