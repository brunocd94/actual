import { useSyncedPref } from './useSyncedPref';

export function useDateFormat() {
  useSyncedPref('dateFormat');
  return 'dd/MM/yyyy HH:mm';
}
