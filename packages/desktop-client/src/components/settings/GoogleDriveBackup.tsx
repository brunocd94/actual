import { useEffect, useState } from 'react';
import { Trans, useTranslation } from 'react-i18next';

import { ButtonWithLoading } from '@actual-app/components/button';
import { styles } from '@actual-app/components/styles';
import { Text } from '@actual-app/components/text';
import { theme } from '@actual-app/components/theme';

import { useMetadataPref } from '#hooks/useMetadataPref';
import {
  backupBudgetToGoogleDrive,
  googleDriveBackupUpdatedEvent,
  getGoogleAccount,
  signInWithGoogle,
  getLastGoogleDriveBackupAt,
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
    } catch (signInError) {
      console.error('Google sign-in failed:', signInError);
      setError(t('Could not connect to Google.'));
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
    } catch (syncError) {
      console.error('Manual Google Drive sync failed:', syncError);
      setError(t('Could not synchronize with Google Drive.'));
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
          Automatic backups run every 4 hours. The budget remains stored locally
          on this device.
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
