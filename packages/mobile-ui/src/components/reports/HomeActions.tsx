import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Button } from '@actual-app/components/button';
import {
  SvgCog,
  SvgNotifications,
  SvgReports,
  SvgUser,
} from '@actual-app/components/icons/v1';

import { useNavigate } from '#hooks/useNavigate';
import {
  getGoogleAccount,
  googleDriveBackupUpdatedEvent,
} from '#util/googleDriveBackup';

export function HomeProfileButton() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [account, setAccount] = useState(() => getGoogleAccount());
  const [failedPicture, setFailedPicture] = useState<string | null>(null);

  useEffect(() => {
    const refresh = () => setAccount(getGoogleAccount());
    window.addEventListener(googleDriveBackupUpdatedEvent, refresh);
    return () =>
      window.removeEventListener(googleDriveBackupUpdatedEvent, refresh);
  }, []);

  return (
    <Button
      variant="bare"
      aria-label={t('Google account')}
      onPress={() =>
        void navigate('/settings/google-drive', {
          state: { returnToHome: true },
        })
      }
      style={{
        width: 40,
        height: 40,
        marginLeft: 8,
        border: '1px solid currentColor',
        borderRadius: '50%',
        overflow: 'hidden',
      }}
    >
      {account?.picture && account.picture !== failedPicture ? (
        <img
          src={account.picture}
          alt=""
          referrerPolicy="no-referrer"
          onError={() => setFailedPicture(account.picture ?? null)}
          style={{
            width: 30,
            height: 30,
            borderRadius: '50%',
            objectFit: 'cover',
          }}
        />
      ) : (
        <SvgUser width={20} height={20} />
      )}
    </Button>
  );
}

export function HomeSettingsButton() {
  const { t } = useTranslation();
  const navigate = useNavigate();

  return (
    <Button
      variant="bare"
      aria-label={t('Settings')}
      onPress={() => void navigate('/settings')}
      style={{ width: 40, height: 40, marginRight: 8, borderRadius: '50%' }}
    >
      <SvgCog width={20} height={20} />
    </Button>
  );
}

export function HomePendingButton() {
  const { t } = useTranslation();
  const navigate = useNavigate();

  return (
    <Button
      variant="bare"
      aria-label={t('Pendências')}
      onPress={() => void navigate('/pending')}
      style={{ width: 40, height: 40, borderRadius: '50%' }}
    >
      <SvgNotifications width={20} height={20} />
    </Button>
  );
}

export function HomeMonthlyBalanceButton() {
  const { t } = useTranslation();
  const navigate = useNavigate();

  return (
    <Button
      variant="bare"
      aria-label={t('Balanço mensal')}
      onPress={() => void navigate('/monthly-balance')}
      style={{ width: 40, height: 40, borderRadius: '50%' }}
    >
      <SvgReports width={20} height={20} />
    </Button>
  );
}
