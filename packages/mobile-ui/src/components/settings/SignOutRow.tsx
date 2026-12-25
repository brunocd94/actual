import { useState } from 'react';
import { Trans, useTranslation } from 'react-i18next';

import { Button, ButtonWithLoading } from '@myfinances/components/button';
import { Text } from '@myfinances/components/text';
import { theme } from '@myfinances/components/theme';
import { spacing } from '@myfinances/components/tokens';
import { View } from '@myfinances/components/view';

import { useDispatch } from '#redux';
import { clearLocalData } from '#util/clearLocalData';
import { backupToCloud, disconnectCloudAccount } from '#util/cloudSync';
import { formatFailure } from '#util/errorNotification';

import { SettingsRow } from './SettingsRow';

// Leaving an account, keeping its data here or not.
export function SignOutRow() {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const [isConfirming, setIsConfirming] = useState(false);
  const [isRemoving, setIsRemoving] = useState(false);
  const [error, setError] = useState('');

  async function signOutAndRemove() {
    setIsRemoving(true);
    setError('');
    try {
      // Nothing leaves the device before it is safe in the account.
      await backupToCloud(true);
      await clearLocalData(dispatch);
    } catch (cause) {
      console.error('Could not sign out and remove the data:', cause);
      setError(
        `${t('Could not sign out.')}\n${formatFailure({
          expected: t(
            'a backup to be sent and then the data removed from this device.',
          ),
          actual: t('Check your data before trying again.'),
          error: cause,
        })}`,
      );
    } finally {
      setIsRemoving(false);
    }
  }

  return (
    <SettingsRow
      title={<Trans>Sign out</Trans>}
      description={
        <Trans>
          Keep the data here to go on using it, or remove it to separate this
          account from the next one. It is backed up before being removed.
        </Trans>
      }
      control={
        !isConfirming && (
          <Button
            style={{ minHeight: 44 }}
            onPress={() => {
              setError('');
              setIsConfirming(true);
            }}
          >
            <Trans>Sign out</Trans>
          </Button>
        )
      }
    >
      {isConfirming && (
        <View style={{ gap: spacing.md }}>
          <Button
            style={{ minHeight: 44 }}
            isDisabled={isRemoving}
            onPress={() => {
              setIsConfirming(false);
              disconnectCloudAccount();
            }}
          >
            <Trans>Sign out and keep the data</Trans>
          </Button>
          <ButtonWithLoading
            style={{ minHeight: 44, color: theme.errorText }}
            isLoading={isRemoving}
            isDisabled={isRemoving}
            onPress={signOutAndRemove}
          >
            <Trans>Sign out and remove the data from this device</Trans>
          </ButtonWithLoading>
          <Button
            variant="bare"
            style={{ minHeight: 44 }}
            isDisabled={isRemoving}
            onPress={() => setIsConfirming(false)}
          >
            <Trans>Cancel</Trans>
          </Button>
        </View>
      )}
      {error && (
        <Text
          role="alert"
          style={{ color: theme.errorText, whiteSpace: 'pre-line' }}
        >
          {error}
        </Text>
      )}
    </SettingsRow>
  );
}
