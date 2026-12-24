import React, { useState } from 'react';
import { Trans, useTranslation } from 'react-i18next';

import { ButtonWithLoading } from '@myfinances/components/button';
import { Text } from '@myfinances/components/text';
import { theme } from '@myfinances/components/theme';
import { send } from '@myfinances/core/platform/client/connection';
import { format } from 'date-fns';

import { useMetadataPref } from '#hooks/useMetadataPref';

import { SettingsRow } from './SettingsRow';

export function ExportBudget() {
  const { t } = useTranslation();
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [budgetName] = useMetadataPref('budgetName');
  const [encryptKeyId] = useMetadataPref('encryptKeyId');

  async function onExport() {
    setIsLoading(true);
    setError(null);
    setWarnings([]);

    try {
      const response = await send('export-budget');
      if ('error' in response && response.error) {
        setError(response.error);
        return;
      }
      if (!response.data) {
        setError('export-error');
        return;
      }
      setWarnings(response.warnings ?? []);
      await window.MyFinances.saveFile(
        response.data,
        `${format(new Date(), 'yyyy-MM-dd')}-${budgetName}.zip`,
        t('Export budget'),
      );
    } catch {
      setError('export-error');
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <SettingsRow
      title={t('Export')}
      description={
        encryptKeyId ? (
          <Trans>
            Even though encryption is enabled, the exported zip file will not
            have any encryption.
          </Trans>
        ) : null
      }
      control={
        <ButtonWithLoading onPress={onExport} isLoading={isLoading}>
          <Trans>Export data</Trans>
        </ButtonWithLoading>
      }
    >
      {error && (
        <Text style={{ color: theme.errorText }}>
          <Trans>
            An unknown error occurred while exporting. Please report this as a
            new issue on GitHub.
          </Trans>
        </Text>
      )}
      {warnings.includes('exceeds-import-size-limit') && (
        <Text style={{ color: theme.warningText }}>
          <Trans>
            This export is larger than My Finances can safely re-import. You may
            not be able to restore this backup.
          </Trans>
        </Text>
      )}
      {warnings.includes('may-exceed-available-memory') && (
        <Text style={{ color: theme.warningText }}>
          <Trans>
            This export is larger than the memory available on this device.
            Restoring it here may fail.
          </Trans>
        </Text>
      )}
    </SettingsRow>
  );
}
