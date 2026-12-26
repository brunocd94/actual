import { Trans } from 'react-i18next';

import { Button } from '@myfinances/components/button';
import { styles } from '@myfinances/components/styles';
import { Text } from '@myfinances/components/text';
import { theme } from '@myfinances/components/theme';
import { View } from '@myfinances/components/view';
import * as Platform from '@myfinances/core/shared/platform';

import { createBudget } from '#budgetfiles/budgetfilesSlice';
import { pushModal } from '#modals/modalsSlice';
import { useDispatch } from '#redux';

import { CloudRestore } from './CloudRestore';

export function WelcomeScreen() {
  const dispatch = useDispatch();
  const canSignIn = Platform.isNativeMobileApp && Platform.isAndroid;

  return (
    <View
      style={{
        alignItems: 'center',
        gap: 28,
        width: '100%',
        maxWidth: 400,
        maxHeight: '100%',
        overflowY: 'auto',
        fontSize: 15,
        paddingTop: 20,
        paddingBottom: 'calc(20px + env(safe-area-inset-bottom))',
      }}
    >
      <View style={{ alignItems: 'center', gap: 12, flexShrink: 0 }}>
        <img
          src="/android-chrome-192x192.png"
          alt=""
          width={96}
          height={96}
          style={{ borderRadius: 22 }}
        />
        <Text style={{ ...styles.veryLargeText, textAlign: 'center' }}>
          MyFinances
        </Text>
        <Text style={{ color: theme.pageTextLight, textAlign: 'center' }}>
          <Trans>Your money, clear and kept on your phone.</Trans>
        </Text>
      </View>

      <View style={{ width: '100%', gap: 10, flexShrink: 0 }}>
        {canSignIn && <CloudRestore />}
        <Button
          variant="primary"
          style={{ minHeight: styles.mobileMinHeight, flexShrink: 0 }}
          onPress={() => dispatch(createBudget({}))}
        >
          <Trans>Set up my finances</Trans>
        </Button>
        <Button
          variant="bare"
          style={{
            minHeight: styles.mobileMinHeight,
            color: theme.pageTextLink,
          }}
          onPress={() => dispatch(pushModal({ modal: { name: 'import' } }))}
        >
          <Trans>Import my budget</Trans>
        </Button>
      </View>
    </View>
  );
}
