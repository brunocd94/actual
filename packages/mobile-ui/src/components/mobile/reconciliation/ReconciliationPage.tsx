import { Trans, useTranslation } from 'react-i18next';

import { Button } from '@actual-app/components/button';
import { Text } from '@actual-app/components/text';
import { theme } from '@actual-app/components/theme';
import { View } from '@actual-app/components/view';

import { MobileBackButton } from '#components/mobile/MobileBackButton';
import { MobilePageHeader, Page } from '#components/Page';
import { useAccounts } from '#hooks/useAccounts';
import { useNavigate } from '#hooks/useNavigate';

export function ReconciliationPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { data: accounts = [] } = useAccounts();

  return (
    <Page
      header={
        <MobilePageHeader
          title={t('Reconciliação')}
          leftContent={<MobileBackButton onPress={() => navigate(-1)} />}
        />
      }
      padding={0}
    >
      <View style={{ flex: 1, gap: 12, padding: 12 }}>
        {accounts
          .filter(account => !account.closed)
          .map(account => (
            <View
              key={account.id}
              style={{
                minHeight: 72,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 10,
                padding: 12,
                borderWidth: 1,
                borderColor: theme.settingsCardBorder,
                borderRadius: 12,
                backgroundColor: theme.settingsCardBackground,
              }}
            >
              <View style={{ flex: 1, gap: 3 }}>
                <Text style={{ fontWeight: 700 }}>{account.name}</Text>
                <Text style={{ color: theme.pageTextSubdued, fontSize: 12 }}>
                  <Trans>Compare o saldo real com os lançamentos</Trans>
                </Text>
              </View>
              <Button
                variant="primary"
                onPress={() =>
                  void navigate(`/accounts/${account.id}?reconcile=1`)
                }
              >
                <Trans>Reconciliar</Trans>
              </Button>
            </View>
          ))}
      </View>
    </Page>
  );
}
