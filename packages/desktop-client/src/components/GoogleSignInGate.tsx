import { useState } from 'react';
import type { ReactNode } from 'react';
import { Trans } from 'react-i18next';

import { ButtonWithLoading } from '@actual-app/components/button';
import { SvgWallet } from '@actual-app/components/icons/v1';
import { styles } from '@actual-app/components/styles';
import { Text } from '@actual-app/components/text';
import { theme } from '@actual-app/components/theme';
import { View } from '@actual-app/components/view';
import * as Platform from '@actual-app/core/shared/platform';

import { useNavigate } from '#hooks/useNavigate';
import { getGoogleAccount, signInWithGoogle } from '#util/googleDriveBackup';

type GoogleSignInGateProps = {
  children: ReactNode;
};

export function GoogleSignInGate({ children }: GoogleSignInGateProps) {
  const navigate = useNavigate();
  const [account, setAccount] = useState(() =>
    Platform.isNativeMobileApp && Platform.isAndroid
      ? getGoogleAccount()
      : null,
  );
  const [isLoading, setIsLoading] = useState(false);
  const [hasError, setHasError] = useState(false);

  if (!Platform.isNativeMobileApp || !Platform.isAndroid || account) {
    return children;
  }

  async function onSignIn() {
    setIsLoading(true);
    setHasError(false);
    try {
      setAccount(await signInWithGoogle());
      void navigate('/home', { replace: true });
    } catch (error) {
      console.error('Google sign-in failed:', error);
      setHasError(true);
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <View
      style={{
        alignItems: 'center',
        justifyContent: 'center',
        height: '100%',
        padding: 24,
        color: theme.pageText,
      }}
    >
      <View style={{ alignItems: 'center', gap: 16, maxWidth: 440 }}>
        <SvgWallet
          width={48}
          height={48}
          style={{ color: theme.pageTextPositive }}
        />
        <Text style={{ ...styles.veryLargeText, textAlign: 'center' }}>
          <Trans>Connect your Google account</Trans>
        </Text>
        <Text style={{ textAlign: 'center', color: theme.pageTextLight }}>
          <Trans>
            Your budget stays on this device. My Finances saves a backup to your
            Google Drive when you open the app.
          </Trans>
        </Text>
        <Text
          style={{
            textAlign: 'center',
            color: theme.pageTextLight,
            fontSize: 13,
          }}
        >
          <Trans>
            Google Drive backups are not encrypted by My Finances. Anyone with
            access to the backup file can read its contents.
          </Trans>
        </Text>
        <Text
          style={{
            textAlign: 'center',
            color: theme.pageTextLight,
            fontSize: 13,
          }}
        >
          <Trans>
            The first backup will ask permission to save files in your Google
            Drive.
          </Trans>
        </Text>
        <ButtonWithLoading
          variant="primary"
          isLoading={isLoading}
          onPress={onSignIn}
          style={{ width: '100%', maxWidth: 320 }}
        >
          <Trans>Continue with Google</Trans>
        </ButtonWithLoading>
        {hasError && (
          <Text style={{ color: theme.errorText, textAlign: 'center' }}>
            <Trans>
              Could not connect to Google. Check your connection and try again.
            </Trans>
          </Text>
        )}
      </View>
    </View>
  );
}
