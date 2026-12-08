import { Trans, useTranslation } from 'react-i18next';

import { Select } from '@actual-app/components/select';
import { theme } from '@actual-app/components/theme';
import type { Theme } from '@actual-app/core/types/prefs';
import { css } from '@emotion/css';

import { themeOptions, useTheme } from '#style';

import { SettingsGroup } from './SettingsGroup';
import { SettingsRow } from './SettingsRow';

export function ThemeSettings() {
  const { t } = useTranslation();
  const [activeTheme, switchTheme] = useTheme();

  return (
    <SettingsGroup
      title={t('Themes')}
      description={
        <Trans>
          <span>Themes</span> change the user interface colors.
        </Trans>
      }
    >
      <SettingsRow
        title={t('Theme')}
        control={
          <Select<string>
            onChange={value => switchTheme(value as Theme)}
            value={activeTheme}
            options={themeOptions}
            className={css({
              '&[data-hovered]': {
                backgroundColor: theme.buttonNormalBackgroundHover,
              },
              maxWidth: '100%',
            })}
          />
        }
      />
    </SettingsGroup>
  );
}
