import React from 'react';
import { useTranslation } from 'react-i18next';

import { Select } from '@myfinances/components/select';
import type { SelectOption } from '@myfinances/components/select';

import { useGlobalPref } from '#hooks/useGlobalPref';
import {
  availableLanguages,
  DEFAULT_LANGUAGE,
  setI18NextLanguage,
} from '#i18n';

import { SettingsGroup } from './SettingsGroup';
import { SettingsRow } from './SettingsRow';

const languageDisplayNameOverride: { [key: string]: string } = {
  'pt-BR': 'Português (Brasil)',
};

const languageOptions = (): SelectOption[] =>
  availableLanguages.map(lang => [
    lang,
    lang in languageDisplayNameOverride
      ? languageDisplayNameOverride[lang]
      : new Intl.DisplayNames([lang], {
          type: 'language',
        }).of(lang) || lang,
  ]) as SelectOption[];

export function LanguageSettings() {
  const { t } = useTranslation();
  const [language, setLanguage] = useGlobalPref('language');
  const isEnabled = !!availableLanguages.length;

  return (
    <SettingsGroup title={t('Language')}>
      <SettingsRow
        title={t('Display language')}
        control={
          <Select
            aria-label={t('Select language')}
            options={languageOptions()}
            value={isEnabled ? language || DEFAULT_LANGUAGE : 'not-available'}
            defaultLabel={
              isEnabled ? t('Select language') : t('No languages available')
            }
            onChange={value => {
              setLanguage(value);
              setI18NextLanguage(value);
            }}
            disabled={!isEnabled}
          />
        }
      />
    </SettingsGroup>
  );
}
