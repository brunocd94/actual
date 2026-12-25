import { useEffect, useState } from 'react';
import { Trans, useTranslation } from 'react-i18next';

import { ButtonWithLoading } from '@myfinances/components/button';
import { Text } from '@myfinances/components/text';
import { theme } from '@myfinances/components/theme';
import { spacing } from '@myfinances/components/tokens';
import { View } from '@myfinances/components/view';

import type { CloudProviderName } from '#util/cloudBackup';
import type { CloudAccount } from '#util/cloudStorage';
import { getCloudName, signInToCloud } from '#util/cloudSync';
import { formatFailure } from '#util/errorNotification';
import { isMicrosoftAvailable } from '#util/oneDriveStorage';

// The choice between Google and Microsoft. Signing in to one leaves the other.
export function CloudSignInButtons({
  onSignedIn,
}: {
  onSignedIn?: (account: CloudAccount) => void | Promise<void>;
}) {
  const { t } = useTranslation();
  const [signingIn, setSigningIn] = useState<CloudProviderName | null>(null);
  const [hasMicrosoft, setHasMicrosoft] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    void isMicrosoftAvailable().then(setHasMicrosoft);
  }, []);

  async function signIn(provider: CloudProviderName) {
    setSigningIn(provider);
    setError('');
    try {
      await onSignedIn?.(await signInToCloud(provider));
    } catch (cause) {
      console.error('Cloud sign-in failed:', cause);
      const cloud = getCloudName(provider);
      // The provider's own reason tells a setup problem from a network one.
      setError(
        `${t('Could not connect to {{cloud}}.', { cloud })}\n${formatFailure({
          expected: t('the account to be connected to the app.'),
          actual: t('The account was not connected.'),
          error: cause,
        })}`,
      );
    } finally {
      setSigningIn(null);
    }
  }

  return (
    <View style={{ gap: spacing.md, width: '100%' }}>
      <ButtonWithLoading
        style={{ minHeight: 44 }}
        isLoading={signingIn === 'google'}
        isDisabled={signingIn !== null}
        onPress={() => signIn('google')}
      >
        <Trans>Sign in with Google</Trans>
      </ButtonWithLoading>
      <ButtonWithLoading
        style={{ minHeight: 44 }}
        isLoading={signingIn === 'microsoft'}
        isDisabled={signingIn !== null || !hasMicrosoft}
        onPress={() => signIn('microsoft')}
      >
        <Trans>Sign in with Microsoft</Trans>
      </ButtonWithLoading>
      {!hasMicrosoft && (
        <Text style={{ color: theme.pageTextLight, textAlign: 'center' }}>
          <Trans>OneDrive is not set up in this version yet.</Trans>
        </Text>
      )}
      {error && (
        <Text
          role="alert"
          style={{ color: theme.errorText, whiteSpace: 'pre-line' }}
        >
          {error}
        </Text>
      )}
    </View>
  );
}
