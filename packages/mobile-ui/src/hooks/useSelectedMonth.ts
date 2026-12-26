import * as monthUtils from '@myfinances/core/shared/months';

import { useLocalPref } from './useLocalPref';

// The month every screen is showing: changing it on one changes it on all.
export function useSelectedMonth() {
  const [month, setMonth] = useLocalPref('ui.balanceMonth');
  return [month ?? monthUtils.currentMonth(), setMonth] as const;
}
