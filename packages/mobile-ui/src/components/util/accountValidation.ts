import { t } from 'i18next';

// Accounts may share a name; only an empty one is refused.
export function validateAccountName(newAccountName: string): string {
  return newAccountName.trim().length ? '' : t('Name cannot be blank.');
}
