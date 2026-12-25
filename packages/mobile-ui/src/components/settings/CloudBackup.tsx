import { useState } from 'react';
import { Trans, useTranslation } from 'react-i18next';

import { ButtonWithLoading } from '@myfinances/components/button';
import { styles } from '@myfinances/components/styles';
import { Text } from '@myfinances/components/text';
import { theme } from '@myfinances/components/theme';

import { CloudSignInButtons } from '#components/cloud/CloudSignInButtons';
import { useCloudAccount } from '#hooks/useCloudAccount';
import { useQuickStatus } from '#hooks/useQuickStatus';
import { addNotification } from '#notifications/notificationsSlice';
import { useDispatch } from '#redux';
import {
  backupToCloud,
  existingFullBackupError,
  getCloudName,
} from '#util/cloudSync';
import { formatFailure, getErrorNotification } from '#util/errorNotification';
import { restoreAndOpen } from '#util/restoreAndOpen';

import { SettingsGroup } from './SettingsGroup';
import { SettingsRow } from './SettingsRow';
import { SignOutRow } from './SignOutRow';

export function CloudBackupSettings() {
  const { t, i18n } = useTranslation();
  const dispatch = useDispatch();
  const { account, lastBackupAt } = useCloudAccount();
  const [isSyncing, setIsSyncing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { showSuccess } = useQuickStatus();
  const cloud = getCloudName(account?.provider);

  async function onSyncNow() {
    setIsSyncing(true);
    setError(null);
    try {
      await backupToCloud(true);
      showSuccess(t('{{cloud}} synchronized', { cloud }));
    } catch (syncError) {
      console.error('Manual cloud sync failed:', syncError);
      setError(
        syncError instanceof Error &&
          syncError.message === existingFullBackupError
          ? t(
              'This account already has a backup. Restore it before creating another one.',
            )
          : `${t('Could not synchronize with {{cloud}}.', { cloud })}\n${formatFailure(
              {
                expected: t('a new copy to be sent to the cloud.'),
                actual: t(
                  'The copy was not sent; the data is still on this device.',
                ),
                error: syncError,
              },
            )}`,
      );
    } finally {
      setIsSyncing(false);
    }
  }

  async function onRestore() {
    if (
      !window.confirm(
        t(
          'Restore a copy of every budget from {{cloud}}? Existing budgets will not be replaced.',
          { cloud },
        ),
      )
    ) {
      return;
    }
    try {
      // Closes the budget, which leaves this screen.
      await restoreAndOpen(dispatch);
    } catch (restoreError) {
      console.error('Cloud restore failed:', restoreError);
      dispatch(
        addNotification({
          notification: getErrorNotification({
            title: t(
              'Could not restore the backup. Check your account and connection, then try again.',
            ),
            expected: t('the backup data to be loaded on this device.'),
            actual: t('The backup was not restored.'),
            error: restoreError,
          }),
        }),
      );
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
      title={<Trans>Cloud backup</Trans>}
      description={
        <Trans>
          The backup runs at 0h, 6h, 12h and 18h, even with the app closed.
          Android may delay it to save battery. A failed backup is tried once
          more after 30 minutes. Budgets remain on this device.
        </Trans>
      }
    >
      {account && (
        <>
          <SettingsRow title={cloud} description={account.email} />
          <SettingsRow
            title={<Trans>Last synchronization</Trans>}
            description={lastBackupLabel}
            control={
              <ButtonWithLoading
                variant="primary"
                isLoading={isSyncing}
                onPress={onSyncNow}
              >
                <Trans>Sync now</Trans>
              </ButtonWithLoading>
            }
          />
          <SettingsRow
            title={<Trans>Restore backup</Trans>}
            description={
              <Trans>Brings the budgets of this account to this device.</Trans>
            }
            control={
              <ButtonWithLoading onPress={onRestore}>
                <Trans>Restore</Trans>
              </ButtonWithLoading>
            }
          />
          <SignOutRow />
        </>
      )}
      <SettingsRow
        title={
          account ? (
            <Trans>Change account or service</Trans>
          ) : (
            <Trans>Choose where to keep your backup</Trans>
          )
        }
        description={
          <Trans>Only one account can be connected at a time.</Trans>
        }
      >
        <CloudSignInButtons onSignedIn={() => setError(null)} />
      </SettingsRow>
      {error && (
        <SettingsRow
          title={<Trans>Error</Trans>}
          description={
            <Text
              role="alert"
              style={{
                ...styles.smallText,
                color: theme.errorText,
                whiteSpace: 'pre-line',
              }}
            >
              {error}
            </Text>
          }
        />
      )}
    </SettingsGroup>
  );
}
