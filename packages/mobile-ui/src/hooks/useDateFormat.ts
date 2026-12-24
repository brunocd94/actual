import { DEFAULT_DATE_FORMAT } from '#util/regionalDefaults';

import { useSyncedPref } from './useSyncedPref';

export function useDateFormat() {
  const [dateFormat] = useSyncedPref('dateFormat');
  // What the app shows with this are calendar days, which have no time.
  return (dateFormat || DEFAULT_DATE_FORMAT).replace(' HH:mm', '');
}
