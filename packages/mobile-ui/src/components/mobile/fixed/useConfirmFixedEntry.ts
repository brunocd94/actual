import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { send } from '@myfinances/core/platform/client/connection';
import * as monthUtils from '@myfinances/core/shared/months';
import type { ScheduleEntity } from '@myfinances/core/types/models';

import { useUndo } from '#hooks/useUndo';
import { addNotification } from '#notifications/notificationsSlice';
import { useDispatch } from '#redux';
import { getErrorNotification } from '#util/errorNotification';

// Turns the next occurrence of a fixed entry into a real transaction.
export function useConfirmFixedEntry() {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const { showUndoNotification } = useUndo();
  const [isConfirming, setIsConfirming] = useState(false);

  async function confirm(schedule: ScheduleEntity) {
    setIsConfirming(true);
    try {
      await send('schedule/post-transaction', {
        id: schedule.id,
        // Confirming early posts today; overdue ones keep their own date.
        today: schedule.next_date > monthUtils.currentDay(),
        confirm: true,
      });
      showUndoNotification({
        message: t('Lançamento efetivado'),
        timeout: 3000,
      });
    } catch (error) {
      console.error('Unable to confirm fixed entry:', error);
      dispatch(
        addNotification({
          notification: getErrorNotification({
            title: t('Não foi possível efetivar o lançamento'),
            expected: t('o lançamento fixo virar uma transação efetivada.'),
            error,
          }),
        }),
      );
    } finally {
      setIsConfirming(false);
    }
  }

  return { confirm, isConfirming };
}
