// @ts-strict-ignore
import * as asyncStorage from '#platform/server/asyncStorage';
import type { GlobalPrefsJson } from '#types/prefs';

export const APP_CONFIG_ENTRY = 'app-config.json';

const BACKUP_GLOBAL_PREF_KEYS = [
  'language',
  'theme',
  'preferred-dark-theme',
  'installed-custom-theme',
  'installed-custom-dark-theme',
  'custom-css-override',
  'plugin-theme',
  'plugins',
  'notifyWhenUpdateIsAvailable',
  'lastSeenNewsDate',
  'showNewsFeed',
  'floating-sidebar',
  'category-expanded-state',
  'max-months',
] as const satisfies readonly (keyof GlobalPrefsJson)[];

export function createAppConfigPayload(
  values: Partial<Record<(typeof BACKUP_GLOBAL_PREF_KEYS)[number], unknown>>,
) {
  return {
    version: 1,
    preferences: Object.fromEntries(
      BACKUP_GLOBAL_PREF_KEYS.flatMap(key =>
        values[key] === undefined || values[key] === null
          ? []
          : [[key, values[key]]],
      ),
    ),
  };
}

export function getAppConfigKeyValues(parsed: unknown) {
  if (
    typeof parsed !== 'object' ||
    parsed === null ||
    !('preferences' in parsed) ||
    typeof parsed.preferences !== 'object' ||
    parsed.preferences === null
  ) {
    return [];
  }

  const preferences = parsed.preferences as Record<string, unknown>;
  return BACKUP_GLOBAL_PREF_KEYS.flatMap(key => {
    const value = preferences[key];
    if (value === undefined || value === null) {
      return [];
    }
    return [[key, value] as const];
  });
}

export async function exportAppConfig(): Promise<Uint8Array> {
  const values = await asyncStorage.multiGet(BACKUP_GLOBAL_PREF_KEYS);
  return Buffer.from(JSON.stringify(createAppConfigPayload(values)));
}

export async function importAppConfig(contents: Uint8Array): Promise<void> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(Buffer.from(contents).toString('utf8'));
  } catch {
    return;
  }

  const keyValues: Array<
    [(typeof BACKUP_GLOBAL_PREF_KEYS)[number], string | boolean]
  > = [];
  for (const [key, value] of getAppConfigKeyValues(parsed)) {
    if (typeof value === 'string' || typeof value === 'boolean') {
      keyValues.push([key, value]);
    }
  }
  await asyncStorage.multiSet(keyValues);
}
