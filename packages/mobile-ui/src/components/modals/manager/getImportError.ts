import { t } from 'i18next';

import { formatFailure } from '#util/errorNotification';

// Says why a file could not be imported and which file to pick instead.
export function getImportError(cause: unknown): string {
  const code = cause instanceof Error ? cause.message : getMessage(cause);
  switch (code) {
    case 'not-ynab4':
      return t(
        'This file is not a YNAB4 budget. Select the .zip file of your .ynab4 folder.',
      );
    case 'not-ynab5':
      return t(
        'This file is not a nYNAB export. Select the .json file exported from nYNAB.',
      );
    case 'not-zip-file':
      return t(
        'This file is not a .zip file. Select the file created by "Export data".',
      );
    case 'invalid-zip-file':
      return t(
        'This .zip file does not hold one MyFinances budget. Select the file created by "Export data". To restore a cloud backup, sign in on the first screen.',
      );
    case 'invalid-meta-file':
      return t(
        'The information inside this .zip file is damaged. Export the data again and select the new file.',
      );
    default:
      return `${t('Could not import this file.')}\n${formatFailure({
        expected: t('the data in the file to be copied to a new budget.'),
        actual: t('Nothing was imported.'),
        error: cause,
      })}`;
  }
}

function getMessage(cause: unknown) {
  return typeof cause === 'object' && cause !== null && 'message' in cause
    ? String(cause.message)
    : String(cause);
}
