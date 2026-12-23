import * as Platform from '@actual-app/core/shared/platform';

// What the app uses when there is no preference. Tests replace this module, see
// testing/setupTests.ts.
export const DEFAULT_LOCALE: string = Platform.isPlaywright ? 'en' : 'pt-BR';
export const DEFAULT_NUMBER_FORMAT = 'dot-comma';
export const DEFAULT_DATE_FORMAT = 'dd/MM/yyyy HH:mm';
