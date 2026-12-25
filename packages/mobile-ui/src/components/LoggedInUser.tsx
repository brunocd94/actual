import React, { useCallback, useEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import { Trans, useTranslation } from 'react-i18next';

import { Button } from '@myfinances/components/button';
import { Menu } from '@myfinances/components/menu';
import { Popover } from '@myfinances/components/popover';
import { styles } from '@myfinances/components/styles';
import { Text } from '@myfinances/components/text';
import { theme } from '@myfinances/components/theme';
import { Tooltip } from '@myfinances/components/tooltip';
import { View } from '@myfinances/components/view';
import { listen } from '@myfinances/core/platform/client/connection';
import type { TransObjectLiteral } from '@myfinances/core/types/util';

import { closeBudget } from '#budgetfiles/budgetfilesSlice';
import { useMetadataPref } from '#hooks/useMetadataPref';
import { useNavigate } from '#hooks/useNavigate';
import { useDispatch, useSelector } from '#redux';
import { getUserData, signOut } from '#users/usersSlice';
import { cloudBackupUpdatedEvent, getLastCloudBackupAt } from '#util/cloudSync';

import { PrivacyFilter } from './PrivacyFilter';
import { useMultiuserEnabled, useServerURL } from './ServerContext';

type LoggedInUserProps = {
  hideIfNoServer?: boolean;
  style?: CSSProperties;
};

export function LoggedInUser({ hideIfNoServer, style }: LoggedInUserProps) {
  const { t, i18n } = useTranslation();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const userData = useSelector(state => state.user.data);
  const [loading, setLoading] = useState(true);
  const [menuOpen, setMenuOpen] = useState(false);
  const serverUrl = useServerURL();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const [budgetId] = useMetadataPref('id');
  const multiuserEnabled = useMultiuserEnabled();
  const hasSyncedPrefs = useSelector(state => state.prefs.synced);
  const [lastBackupAt, setLastBackupAt] = useState<number | null>(null);

  useEffect(() => {
    const refreshBackupStatus = () => {
      setLastBackupAt(budgetId ? getLastCloudBackupAt() : null);
    };

    refreshBackupStatus();
    window.addEventListener(cloudBackupUpdatedEvent, refreshBackupStatus);
    return () =>
      window.removeEventListener(cloudBackupUpdatedEvent, refreshBackupStatus);
  }, [budgetId]);

  const initializeUserData = useCallback(async () => {
    try {
      await dispatch(getUserData());
    } catch (error) {
      console.error('Failed to initialize user data:', error);
    } finally {
      setLoading(false);
    }
  }, [dispatch]);

  useEffect(() => {
    void initializeUserData();
  }, [initializeUserData]);

  useEffect(() => {
    return listen('sync-event', ({ type }) => {
      setLoading(type === 'start');
    });
  }, []);

  async function onCloseBudget() {
    await dispatch(closeBudget());
  }

  async function onChangePassword() {
    await onCloseBudget();
    void navigate('/change-password');
  }

  const handleMenuSelect = async (type: string) => {
    setMenuOpen(false);

    switch (type) {
      case 'change-password':
        void onChangePassword();
        break;
      case 'sign-in':
        await onCloseBudget();
        void navigate('/login');
        break;
      case 'sign-out':
        void dispatch(signOut());
        break;
      default:
        break;
    }
  };

  if (hideIfNoServer && !serverUrl) return null;

  if (loading && serverUrl) {
    return (
      <Text
        style={{
          color: theme.pageTextLight,
          fontStyle: 'italic',
          ...styles.delayedFadeIn,
          ...style,
        }}
      >
        <Trans>Connecting...</Trans>
      </Text>
    );
  }

  type MenuItem = {
    name: string;
    text: string;
  };

  const getMenuItems = (): (MenuItem | typeof Menu.line)[] => {
    const baseMenu: (MenuItem | typeof Menu.line)[] = [];
    if (
      serverUrl &&
      !userData?.offline &&
      userData?.loginMethod === 'password'
    ) {
      baseMenu.push({ name: 'change-password', text: t('Change password') });
    }
    if (serverUrl) {
      baseMenu.push({ name: 'sign-out', text: t('Sign out') });
    }
    return baseMenu;
  };

  const backupDate = lastBackupAt
    ? new Intl.DateTimeFormat(i18n.resolvedLanguage || i18n.language, {
        dateStyle: 'short',
        timeStyle: 'short',
      }).format(lastBackupAt)
    : null;
  const backupStatus = backupDate
    ? t('Last backup: {{date}}', { date: backupDate })
    : t('No backup yet');
  const backupTooltip = backupDate
    ? t('Last cloud backup: {{date}}', { date: backupDate })
    : t('No cloud backup yet');
  const menuItems = getMenuItems().filter(Boolean);

  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', ...style }}>
      <Tooltip
        placement="bottom end"
        content={backupTooltip}
        triggerProps={{ isDisabled: menuOpen }}
      >
        {menuItems.length > 0 ? (
          <Button
            ref={triggerRef}
            variant="bare"
            onPress={() => setMenuOpen(true)}
          >
            {backupStatus}
          </Button>
        ) : (
          <Text>{backupStatus}</Text>
        )}
      </Tooltip>
      {!loading &&
        multiuserEnabled &&
        userData &&
        userData?.displayName &&
        !hasSyncedPrefs && (
          <small>
            (
            <Trans>
              logged in as:{' '}
              <span>
                {{ userName: userData?.displayName } as TransObjectLiteral}
              </span>
            </Trans>
            )
          </small>
        )}
      {!loading &&
        multiuserEnabled &&
        userData &&
        userData?.displayName &&
        hasSyncedPrefs && (
          <small>
            (
            <Trans>
              logged in as:{' '}
              <span>
                <PrivacyFilter>
                  {{ userName: userData?.displayName } as TransObjectLiteral}
                </PrivacyFilter>
              </span>
            </Trans>
            )
          </small>
        )}

      {menuItems.length > 0 && (
        <Popover
          offset={8}
          triggerRef={triggerRef}
          isOpen={menuOpen}
          onOpenChange={() => setMenuOpen(false)}
        >
          <Menu onMenuSelect={handleMenuSelect} items={menuItems} />
        </Popover>
      )}
    </View>
  );
}
