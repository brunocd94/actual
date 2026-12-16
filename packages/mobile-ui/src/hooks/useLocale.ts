import { getLocale } from '@actual-app/core/shared/locale';

import { DEFAULT_LANGUAGE } from '#i18n';

import { useGlobalPref } from './useGlobalPref';

/** The user's language code (BCP 47), falling back to the browser's. */
export function useLanguage() {
  const [language] = useGlobalPref('language');
  return language === undefined
    ? DEFAULT_LANGUAGE
    : language || navigator.language || DEFAULT_LANGUAGE;
}

export function useLocale() {
  return getLocale(useLanguage());
}
