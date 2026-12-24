import type { LocalPrefs } from '#types/prefs';

export const backupLocalPrefKeys = [
  'ui.showClosedAccounts',
  'ui.balanceMonth',
  'ui.creditCardOrder',
  'ui.accountSort',
  'sidebar.accountsOpenState',
  'expand-splits',
  'budget.collapsed',
  'budget.summaryCollapsed',
  'budget.showHiddenCategories',
  'budget.startMonth',
  'flags.updateNotificationShownForVersion',
  'schedules.showCompleted',
  'reportsViewLegend',
  'reportsViewSummary',
  'reportsViewLabel',
  'sidebarWidth',
  'mobile.showSpentColumn',
  'mobile.bankSyncProvidersCollapsed',
  'bankSync.lastAutomaticRun',
] as const satisfies readonly (keyof LocalPrefs)[];

function isValidValue(
  key: (typeof backupLocalPrefKeys)[number],
  value: unknown,
) {
  switch (key) {
    case 'ui.balanceMonth':
    case 'budget.startMonth':
    case 'flags.updateNotificationShownForVersion':
      return typeof value === 'string';
    case 'ui.accountSort':
      return [
        'custom',
        'name-asc',
        'name-desc',
        'balance-desc',
        'balance-asc',
      ].some(option => option === value);
    case 'ui.creditCardOrder':
    case 'budget.collapsed':
      return (
        Array.isArray(value) && value.every(item => typeof item === 'string')
      );
    case 'sidebar.accountsOpenState':
      return (
        typeof value === 'object' &&
        value !== null &&
        !Array.isArray(value) &&
        Object.values(value).every(item => typeof item === 'boolean')
      );
    case 'sidebarWidth':
    case 'bankSync.lastAutomaticRun':
      return typeof value === 'number' && Number.isFinite(value);
    default:
      return typeof value === 'boolean';
  }
}

export function validateBackupClientSettings(
  settings: Record<string, string>,
  budgetIds: string[],
) {
  const allowed = new Map<string, (typeof backupLocalPrefKeys)[number]>(
    budgetIds.flatMap(id =>
      backupLocalPrefKeys.map(key => [`${id}-${key}`, key] as const),
    ),
  );
  for (const [key, json] of Object.entries(settings)) {
    const value: unknown = JSON.parse(json);
    if (key === 'myfinances-mobile-fab-position') {
      if (
        typeof value !== 'object' ||
        value === null ||
        !('left' in value) ||
        typeof value.left !== 'number' ||
        !Number.isFinite(value.left) ||
        !('top' in value) ||
        typeof value.top !== 'number' ||
        !Number.isFinite(value.top)
      ) {
        throw new Error('Invalid floating button position in backup');
      }
    } else {
      const pref = allowed.get(key);
      if (!pref || !isValidValue(pref, value)) {
        throw new Error(`Invalid client setting in backup: ${key}`);
      }
    }
  }
}
