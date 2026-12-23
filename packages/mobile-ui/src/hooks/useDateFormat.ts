import { DEFAULT_DATE_FORMAT } from '#util/regionalDefaults';

import { useSyncedPref } from './useSyncedPref';

export function useDateFormat() {
  const [dateFormat] = useSyncedPref('dateFormat');
  return dateFormat || DEFAULT_DATE_FORMAT;
}
