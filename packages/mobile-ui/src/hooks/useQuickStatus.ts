import { useCallback } from 'react';

import { addNotification } from '#notifications/notificationsSlice';
import { useDispatch } from '#redux';
import { getErrorNotification } from '#util/errorNotification';
import type { Failure } from '#util/errorNotification';

export function useQuickStatus() {
  const dispatch = useDispatch();

  const showSuccess = useCallback(
    (message: string) => {
      dispatch(
        addNotification({
          notification: {
            type: 'message',
            timeout: 1000,
            internal: 'quick-status-success',
            message,
          },
        }),
      );
    },
    [dispatch],
  );

  const showError = useCallback(
    (title: string, failure: Failure) => {
      dispatch(
        addNotification({
          notification: getErrorNotification({ title, ...failure }),
        }),
      );
    },
    [dispatch],
  );

  return { showSuccess, showError };
}
