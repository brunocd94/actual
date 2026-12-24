import { useEffect } from 'react';

import { midnightThemeCss, paletteCss } from '@myfinances/components/themes';
import type { DarkTheme, Theme } from '@myfinances/core/types/prefs';

import { useGlobalPref } from '#hooks/useGlobalPref';

const themes = {
  midnight: { name: 'Midnight', colors: midnightThemeCss },
} as const;

export const themeOptions: Array<[Theme, string]> = [
  ['midnight', themes.midnight.name],
];

export const darkThemeOptions: Array<[DarkTheme, string]> = [
  ['midnight', 'Midnight'],
];

export function useTheme() {
  const [themePreference, setThemePref] = useGlobalPref('theme');
  const activeTheme = 'midnight' as const;

  useEffect(() => {
    if (themePreference !== 'midnight') {
      setThemePref('midnight');
    }
  }, [setThemePref, themePreference]);

  return [
    activeTheme,
    (nextTheme: Theme) => {
      setThemePref(nextTheme === 'midnight' ? 'midnight' : 'midnight');
    },
  ] as const;
}

export function usePreferredDarkTheme() {
  const [darkThemePreference, setDarkTheme] =
    useGlobalPref('preferredDarkTheme');

  useEffect(() => {
    if (darkThemePreference !== 'midnight') {
      setDarkTheme('midnight');
    }
  }, [darkThemePreference, setDarkTheme]);

  return ['midnight' as const, setDarkTheme] as const;
}

export function ThemeStyle() {
  useTheme();
  const themeColors = themes.midnight.colors;

  return (
    <>
      <style>{paletteCss}</style>
      <style>{themeColors}</style>
    </>
  );
}

export function CustomThemeStyle() {
  return null;
}
