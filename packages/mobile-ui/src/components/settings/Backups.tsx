import React from 'react';
import { Trans, useTranslation } from 'react-i18next';

import { SettingsRow } from './SettingsRow';

export function Backups() {
  const { t } = useTranslation();
  const BACKUP_FREQUENCY_MINS = 15;

  return (
    <SettingsRow
      title={t('Backups')}
      description={
        <Trans>
          Backups are taken every {{ BACKUP_FREQUENCY_MINS }} minutes.
        </Trans>
      }
    />
  );
}
