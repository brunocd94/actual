import { useState } from 'react';
import { Trans, useTranslation } from 'react-i18next';

import { Button, ButtonWithLoading } from '@myfinances/components/button';
import { Text } from '@myfinances/components/text';
import { theme } from '@myfinances/components/theme';
import { spacing } from '@myfinances/components/tokens';
import { View } from '@myfinances/components/view';

import { CloudSignInButtons } from '#components/cloud/CloudSignInButtons';
import { useCloudAccount } from '#hooks/useCloudAccount';
import { useDispatch } from '#redux';
import {
  disconnectCloudAccount,
  getCloudName,
  hasCloudBackup,
} from '#util/cloudSync';
import { formatFailure } from '#util/errorNotification';
import { restoreAndOpen } from '#util/restoreAndOpen';

// Before a budget is open: choose a cloud, then restore from it.
export function CloudRestore() {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const { account } = useCloudAccount();
  const [isRestoring, setIsRestoring] = useState(false);
  const [hasBackup, setHasBackup] = useState<boolean | null>(null);
  const [error, setError] = useState('');
  const cloud = getCloudName(account?.provider);

  async function restore() {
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
    setIsRestoring(true);
    setError('');
    try {
      await restoreAndOpen(dispatch);
    } catch (cause) {
      console.error('Cloud restore failed:', cause);
      setError(
        `${t(
          'Could not restore the backup. Check your account and connection, then try again.',
        )}\n${formatFailure({
          expected: t('the backup data to be loaded on this device.'),
          actual: t('The backup was not restored.'),
          error: cause,
        })}`,
      );
    } finally {
      setIsRestoring(false);
    }
  }

  return (
    <View style={{ alignItems: 'center', gap: spacing.md, width: '100%' }}>
      {account ? (
        <>
          <Text style={{ textAlign: 'center' }}>
            {t('Connected to {{cloud}} as {{email}}', {
              cloud,
              email: account.email,
            })}
          </Text>
          {hasBackup !== null && (
            <Text style={{ textAlign: 'center' }}>
              {hasBackup
                ? t('There is a backup in this account.')
                : t('There is no backup in this account yet.')}
            </Text>
          )}
          <ButtonWithLoading
            variant={hasBackup ? 'primary' : 'normal'}
            style={{ minHeight: 44 }}
            isLoading={isRestoring}
            onPress={restore}
          >
            {t('Restore from {{cloud}}', { cloud })}
          </ButtonWithLoading>
          <Button
            variant="bare"
            style={{ minHeight: 44, color: theme.pageTextLink }}
            isDisabled={isRestoring}
            onPress={() => {
              setHasBackup(null);
              setError('');
              disconnectCloudAccount();
            }}
          >
            <Trans>Sign out</Trans>
          </Button>
        </>
      ) : (
        <>
          <Text style={{ color: theme.pageTextLight, textAlign: 'center' }}>
            <Trans>Choose where to keep your backup</Trans>
          </Text>
          <CloudSignInButtons
            onSignedIn={async () => setHasBackup(await hasCloudBackup())}
          />
        </>
      )}
      {error && (
        <Text
          role="alert"
          style={{
            color: theme.errorText,
            textAlign: 'center',
            whiteSpace: 'pre-line',
          }}
        >
          {error}
        </Text>
      )}
    </View>
  );
}
