import {
  darkThemeCss,
  midnightThemeCss,
  paletteCss,
} from '@actual-app/components/themes';
import type { DarkTheme, Theme } from '@actual-app/core/types/prefs';

import { useGlobalPref } from '#hooks/useGlobalPref';

const themes = {
  dark: { name: 'Dark', colors: darkThemeCss },
  midnight: { name: 'Midnight', colors: midnightThemeCss },
} as const;

export const themeOptions: Array<[Theme, string]> = [
  ['dark', themes.dark.name],
  ['midnight', themes.midnight.name],
];

export const darkThemeOptions: Array<[DarkTheme, string]> = [
  ['dark', themes.dark.name],
  ['midnight', themes.midnight.name],
];

export function useTheme() {
  const [theme = 'dark', setThemePref] = useGlobalPref('theme');
  const activeTheme =
    theme === 'midnight' ? ('midnight' as const) : ('dark' as const);

  return [
    activeTheme,
    (nextTheme: Theme) => {
      setThemePref(nextTheme === 'midnight' ? 'midnight' : 'dark');
    },
  ] as const;
}

export function usePreferredDarkTheme() {
  const [darkTheme = 'dark', setDarkTheme] =
    useGlobalPref('preferredDarkTheme');
  return [darkTheme, setDarkTheme] as const;
}

export function ThemeStyle() {
  const [activeTheme] = useTheme();
  const themeColors =
    activeTheme === 'midnight'
      ? themes.midnight.colors
      : themes.dark.colors;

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
