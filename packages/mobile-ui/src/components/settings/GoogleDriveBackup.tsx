import { useEffect, useState } from 'react';
import { Trans, useTranslation } from 'react-i18next';

import { ButtonWithLoading } from '@myfinances/components/button';
import { styles } from '@myfinances/components/styles';
import { Text } from '@myfinances/components/text';
import { theme } from '@myfinances/components/theme';

import { useMetadataPref } from '#hooks/useMetadataPref';
import { useQuickStatus } from '#hooks/useQuickStatus';
import {
  backupBudgetToGoogleDrive,
  existingFullBackupError,
  getGoogleAccount,
  getLastGoogleDriveBackupAt,
  googleDriveBackupUpdatedEvent,
  signInWithGoogle,
} from '#util/googleDriveBackup';

import { SettingsGroup } from './SettingsGroup';
import { SettingsRow } from './SettingsRow';

export function GoogleDriveBackupSettings() {
  const { t, i18n } = useTranslation();
  const [budgetId] = useMetadataPref('id');
  const [budgetName] = useMetadataPref('budgetName');
  const [account, setAccount] = useState(() => getGoogleAccount());
  const [lastBackupAt, setLastBackupAt] = useState<number | null>(() =>
    budgetId ? getLastGoogleDriveBackupAt(budgetId) : null,
  );
  const [isSyncing, setIsSyncing] = useState(false);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { showSuccess, showError: showQuickError } = useQuickStatus();

  useEffect(() => {
    const refresh = () => {
      setAccount(getGoogleAccount());
      setLastBackupAt(budgetId ? getLastGoogleDriveBackupAt(budgetId) : null);
    };
    window.addEventListener(googleDriveBackupUpdatedEvent, refresh);
    return () =>
      window.removeEventListener(googleDriveBackupUpdatedEvent, refresh);
  }, [budgetId]);

  async function onSignIn() {
    setIsSigningIn(true);
    setError(null);
    try {
      const connectedAccount = await signInWithGoogle();
      setAccount(connectedAccount);
      showSuccess(t('Conta Google conectada com sucesso'));
    } catch (signInError) {
      console.error('Google sign-in failed:', signInError);
      // Google's own reason tells a setup problem apart from a network one.
      const reason = signInError instanceof Error ? signInError.message : '';
      setError(`${t('Could not connect to Google.')} ${reason}`.trim());
      showQuickError(t('Não foi possível conectar ao Google'));
    } finally {
      setIsSigningIn(false);
    }
  }

  async function onSyncNow() {
    if (!budgetId) {
      setError(t('Open a budget before synchronizing.'));
      return;
    }

    setIsSyncing(true);
    setError(null);
    try {
      await backupBudgetToGoogleDrive(
        budgetId,
        budgetName || t('Budget'),
        true,
      );
      setLastBackupAt(getLastGoogleDriveBackupAt(budgetId));
      showSuccess(t('Google Drive sincronizado com sucesso'));
    } catch (syncError) {
      console.error('Manual Google Drive sync failed:', syncError);
      setError(
        syncError instanceof Error &&
          syncError.message === existingFullBackupError
          ? t(
              'A Google Drive backup already exists. Restore it before creating another backup.',
            )
          : t('Could not synchronize with Google Drive.'),
      );
      showQuickError(t('Não foi possível sincronizar o Google Drive'));
    } finally {
      setIsSyncing(false);
    }
  }

  const lastBackupLabel = lastBackupAt
    ? new Intl.DateTimeFormat(i18n.resolvedLanguage || i18n.language, {
        dateStyle: 'medium',
        timeStyle: 'short',
      }).format(lastBackupAt)
    : t('Never');

  return (
    <SettingsGroup
      title={<Trans>Google Drive backup</Trans>}
      description={
        <Trans>
          All budgets are backed up every 4 hours while the app is open and when
          it returns to the foreground. Budgets remain on this device.
        </Trans>
      }
    >
      <SettingsRow
        title={<Trans>Google account</Trans>}
        description={
          account ? (
            account.email
          ) : (
            <Trans>Not connected. Google Drive backups are optional.</Trans>
          )
        }
        control={
          <ButtonWithLoading
            variant="primary"
            isLoading={isSigningIn}
            onPress={onSignIn}
          >
            {account ? (
              <Trans>Change account</Trans>
            ) : (
              <Trans>Connect Google</Trans>
            )}
          </ButtonWithLoading>
        }
      />
      <SettingsRow
        title={<Trans>Last synchronization</Trans>}
        description={lastBackupLabel}
        control={
          <ButtonWithLoading
            variant="primary"
            isLoading={isSyncing}
            isDisabled={!budgetId}
            onPress={onSyncNow}
          >
            <Trans>Sync now</Trans>
          </ButtonWithLoading>
        }
      />
      {error && (
        <SettingsRow
          title={<Trans>Error</Trans>}
          description={
            <Text style={{ ...styles.smallText, color: theme.errorText }}>
              {error}
            </Text>
          }
        />
      )}
    </SettingsGroup>
  );
}
