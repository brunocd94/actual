import { t } from 'i18next';

import type { Notification } from '#notifications/notificationsSlice';
import { backupAuthorizationError } from '#util/cloudBackup';
import { existingFullBackupError, getCloudName } from '#util/cloudSync';
import { formatFailure } from '#util/errorNotification';

export function getCloudBackupErrorNotification(error: unknown): Notification {
  const cloud = getCloudName();
  const isTooLarge =
    error instanceof Error && error.message === 'backup-too-large';
  const needsRestore =
    error instanceof Error && error.message === existingFullBackupError;
  const needsAuthorization =
    error instanceof Error && error.message === backupAuthorizationError;

  const reason = needsAuthorization
    ? t(
        '{{cloud}} asked for authorization again. Sign in again in the backup settings.',
        { cloud },
      )
    : needsRestore
      ? t(
          'This account already has a backup. Restore it before creating another one.',
        )
      : isTooLarge
        ? t(
            'This budget is too large to safely restore from a backup. It is still saved on this device.',
          )
        : t(
            'Your budget is still saved on this device. Check your internet connection and {{cloud}} access; MyFinances will try again next time.',
            { cloud },
          );

  return {
    id: 'cloud-backup-error',
    type: 'error',
    title: t('{{cloud}} backup failed', { cloud }),
    message: formatFailure({
      expected: t('a new copy to be sent to the cloud.'),
      actual: reason,
      error:
        needsAuthorization || needsRestore || isTooLarge ? undefined : error,
    }),
    sticky: true,
  };
}
