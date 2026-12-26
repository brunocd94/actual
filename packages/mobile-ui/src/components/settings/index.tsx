import { useEffect } from 'react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Outlet } from 'react-router';

import { styles } from '@myfinances/components/styles';
import { Text } from '@myfinances/components/text';
import { spacing } from '@myfinances/components/tokens';
import { View } from '@myfinances/components/view';
import { listen } from '@myfinances/core/platform/client/connection';
import { isElectron } from '@myfinances/core/shared/environment';

import appVersion from '#app-version';
import { MobileBackButton } from '#components/mobile/MobileBackButton';
import { mobileNavClearance } from '#components/mobile/MobileNavTabs';
import { MobilePageHeader, Page } from '#components/Page';
import { useServerURL } from '#components/ServerContext';
import { useAppLockStatus } from '#hooks/useAppLockStatus';
import { useMetadataPref } from '#hooks/useMetadataPref';
import { useNavigate } from '#hooks/useNavigate';
import { loadPrefs } from '#prefs/prefsSlice';
import { useDispatch } from '#redux';

import { ApiKeys } from './ApiKeys';
import { AppLockSettings } from './AppLockSettings';
import { AuthSettings } from './AuthSettings';
import { Backups } from './Backups';
import { ClearData } from './ClearData';
import { CloudBackupSettings } from './CloudBackup';
import { EncryptionSettings } from './Encryption';
import { ExportBudget } from './Export';
import { LanguageSettings } from './LanguageSettings';
import { ReminderHistory } from './ReminderHistory';
import { ReminderSettings } from './ReminderSettings';
import { SettingsBackButton } from './SettingsBackButton';
import { SettingsGroup } from './SettingsGroup';
import { SettingsNav } from './SettingsNav';
import { SettingsRow } from './SettingsRow';
function About() {
  const { t } = useTranslation();

  return (
    <SettingsGroup title={t('About')}>
      <SettingsRow
        title={t('Client version')}
        control={
          <Text data-vrt-mask style={styles.tnum}>
            {`v${appVersion.version}`}
          </Text>
        }
      />
    </SettingsGroup>
  );
}

type SettingsSectionsProps = {
  title: string;
  children: ReactNode;
};

function SettingsSections({ title, children }: SettingsSectionsProps) {
  return (
    <Page
      header={
        <MobilePageHeader title={title} leftContent={<SettingsBackButton />} />
      }
    >
      <View
        data-testid="settings"
        style={{
          marginTop: 10,
          flexShrink: 0,
          maxWidth: 640,
          width: '100%',
          gap: spacing.xl,
          paddingBottom: mobileNavClearance(),
        }}
      >
        {children}
      </View>
    </Page>
  );
}

export function SettingsIndex() {
  const { t } = useTranslation();
  const navigate = useNavigate();

  return (
    <Page
      header={
        <MobilePageHeader
          title={t('Settings')}
          leftContent={<MobileBackButton onPress={() => navigate('/home')} />}
        />
      }
    >
      <View
        data-testid="settings"
        style={{
          marginTop: 10,
          flexShrink: 0,
          gap: 30,
          paddingBottom: mobileNavClearance(),
        }}
      >
        <SettingsNav />
      </View>
    </Page>
  );
}

export function GeneralSettings() {
  const { t } = useTranslation();
  const [fileId] = useMetadataPref('cloudFileId');
  const serverURL = useServerURL();
  const [appLockStatus, setAppLockStatus] = useAppLockStatus();

  return (
    <SettingsSections title={t('General')}>
      <About />
      <LanguageSettings />
      {(serverURL || appLockStatus) && (
        <SettingsGroup title={t('Security')}>
          {appLockStatus && (
            <AppLockSettings
              status={appLockStatus}
              onStatusChange={setAppLockStatus}
            />
          )}
          <AuthSettings />
          <EncryptionSettings />
          {serverURL && fileId && (
            <ApiKeys key={`${serverURL}:${fileId}`} fileId={fileId} />
          )}
        </SettingsGroup>
      )}
      <SettingsGroup title={t('Data')}>
        {isElectron() && <Backups />}
        <ExportBudget />
        <ClearData />
      </SettingsGroup>
    </SettingsSections>
  );
}

export function NotificationsSettingsPage() {
  const { t } = useTranslation();

  return (
    <SettingsSections title={t('Notificações')}>
      <ReminderSettings />
      <ReminderHistory />
    </SettingsSections>
  );
}

export function CloudBackupSettingsPage() {
  const { t } = useTranslation();

  return (
    <SettingsSections title={t('Cloud backup')}>
      <CloudBackupSettings />
    </SettingsSections>
  );
}

export function Settings() {
  const dispatch = useDispatch();

  useEffect(() => {
    const unlisten = listen('prefs-updated', () => {
      void dispatch(loadPrefs());
    });

    void dispatch(loadPrefs());
    return () => unlisten();
  }, [dispatch]);

  return <Outlet />;
}
