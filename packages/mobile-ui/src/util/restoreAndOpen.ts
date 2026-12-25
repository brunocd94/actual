import {
  closeBudget,
  loadAllFiles,
  loadBudget,
} from '#budgetfiles/budgetfilesSlice';
import { loadGlobalPrefs } from '#prefs/prefsSlice';
import type { AppDispatch } from '#redux/store';

import { restoreCloudBackup } from './cloudSync';

// Adds the budgets of the cloud backup and opens the one that was open there.
export async function restoreAndOpen(dispatch: AppDispatch) {
  // A backup is only restored with no budget open.
  await dispatch(closeBudget()).unwrap();
  const { budgetId } = await restoreCloudBackup();
  await dispatch(loadGlobalPrefs()).unwrap();
  await dispatch(loadAllFiles()).unwrap();
  await dispatch(loadBudget({ id: budgetId })).unwrap();
}
