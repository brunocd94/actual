import { t } from 'i18next';

import type { Notification } from '#notifications/notificationsSlice';
import { existingFullBackupError } from '#util/googleDriveBackup';

export function getGoogleDriveBackupErrorNotification(
  error: unknown,
): Notification {
  const isTooLarge =
    error instanceof Error && error.message === 'backup-too-large';
  const needsRestore =
    error instanceof Error && error.message === existingFullBackupError;

  return {
    id: 'google-drive-backup-error',
    type: 'error',
    title: t('Google Drive backup failed'),
    message: needsRestore
      ? t(
          'A Google Drive backup already exists. Restore it before creating another backup.',
        )
      : isTooLarge
        ? t(
            'This budget is too large to safely restore from a backup. It is still saved on this device.',
          )
        : t(
            'Your budget is still saved on this device. Check your internet connection and Google Drive access; Actual Budget will try again next time.',
          ),
    sticky: true,
  };
}
