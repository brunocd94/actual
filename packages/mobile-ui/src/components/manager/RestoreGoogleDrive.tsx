import { useState } from 'react';
import { Trans, useTranslation } from 'react-i18next';

import { ButtonWithLoading } from '@myfinances/components/button';
import { Text } from '@myfinances/components/text';
import { theme } from '@myfinances/components/theme';
import { View } from '@myfinances/components/view';

import { loadAllFiles, loadBudget } from '#budgetfiles/budgetfilesSlice';
import { loadGlobalPrefs } from '#prefs/prefsSlice';
import { useDispatch } from '#redux';
import { formatFailure } from '#util/errorNotification';
import {
  getGoogleAccount,
  restoreGoogleDriveBackup,
  signInWithGoogle,
} from '#util/googleDriveBackup';

export function RestoreGoogleDrive() {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const [isRestoring, setIsRestoring] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function restore() {
    if (
      !window.confirm(
        t(
          'Restore a copy of every budget from Google Drive? Existing budgets will not be replaced.',
        ),
      )
    ) {
      return;
    }
    setIsRestoring(true);
    setError(null);
    try {
      if (!getGoogleAccount()) await signInWithGoogle();
      const { budgetId } = await restoreGoogleDriveBackup();
      await dispatch(loadGlobalPrefs()).unwrap();
      await dispatch(loadAllFiles()).unwrap();
      await dispatch(loadBudget({ id: budgetId })).unwrap();
    } catch (restoreError) {
      console.error('Google Drive restore failed:', restoreError);
      setError(
        `${t(
          'Could not restore the Google Drive backup. Check your account and connection, then try again.',
        )}\n${formatFailure({
          expected: t('os dados do backup serem carregados neste aparelho.'),
          actual: t('O backup não foi restaurado.'),
          error: restoreError,
        })}`,
      );
    } finally {
      setIsRestoring(false);
    }
  }

  return (
    <View style={{ alignItems: 'center', gap: 8 }}>
      <ButtonWithLoading
        variant="bare"
        isLoading={isRestoring}
        onPress={restore}
        style={{ color: theme.pageTextLink }}
      >
        <Trans>Restore from Google Drive</Trans>
      </ButtonWithLoading>
      {error && (
        <Text
          role="alert"
          style={{ color: theme.errorText, textAlign: 'center' }}
        >
          {error}
        </Text>
      )}
    </View>
  );
}
