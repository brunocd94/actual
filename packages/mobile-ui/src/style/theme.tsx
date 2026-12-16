import {
  darkThemeCss,
  lightThemeCss,
  midnightThemeCss,
  paletteCss,
} from '@actual-app/components/themes';
import type { DarkTheme, Theme } from '@actual-app/core/types/prefs';

import { useGlobalPref } from '#hooks/useGlobalPref';

import { mobillsLightThemeCss, mobillsThemeCss } from './mobillsTheme';

const themes = {
  dark: { name: 'Dark', colors: darkThemeCss },
  midnight: { name: 'Midnight', colors: midnightThemeCss },
  mobills: { name: 'Mobills (escuro)', colors: mobillsThemeCss },
  mobillsLight: { name: 'Mobills (claro)', colors: mobillsLightThemeCss },
} as const;

export const themeOptions: Array<[Theme, string]> = [
  ['mobillsLight', themes.mobillsLight.name],
  ['mobills', themes.mobills.name],
  ['midnight', themes.midnight.name],
];

export const darkThemeOptions: Array<[DarkTheme, string]> = [
  ['dark', themes.dark.name],
  ['midnight', themes.midnight.name],
];

export function useTheme() {
  const [theme = 'mobills', setThemePref] = useGlobalPref('theme');
  const activeTheme =
    theme === 'midnight' || theme === 'mobillsLight'
      ? theme
      : ('mobills' as const);

  return [
    activeTheme,
    (nextTheme: Theme) => {
      setThemePref(
        nextTheme === 'midnight' || nextTheme === 'mobillsLight'
          ? nextTheme
          : 'mobills',
      );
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
      : activeTheme === 'mobillsLight'
        ? `${lightThemeCss}\n${themes.mobillsLight.colors}`
        : `${lightThemeCss}\n${themes.mobills.colors}`;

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
