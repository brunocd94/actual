import { getLocale } from '@myfinances/core/shared/locale';
import { setDefaultOptions } from 'date-fns';
import i18n from 'i18next';

import { DEFAULT_LANGUAGE } from './i18n';

// Dates formatted without an explicit locale follow the display language too
function applyDateLocale(language: string) {
  setDefaultOptions({ locale: getLocale(language) });
}

applyDateLocale(i18n.language || DEFAULT_LANGUAGE);
i18n.on('languageChanged', applyDateLocale);
