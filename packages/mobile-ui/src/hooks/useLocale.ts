import { getLocale } from '@myfinances/core/shared/locale';

import { DEFAULT_LOCALE } from '#util/regionalDefaults';

import { useGlobalPref } from './useGlobalPref';

/** The user's language code (BCP 47), falling back to the browser's. */
export function useLanguage() {
  const [language] = useGlobalPref('language');
  return language == null
    ? DEFAULT_LOCALE
    : language || navigator.language || DEFAULT_LOCALE;
}

export function useLocale() {
  return getLocale(useLanguage());
}
