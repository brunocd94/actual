import { send } from '@myfinances/core/platform/client/connection';

import { closeBudget } from '#budgetfiles/budgetfilesSlice';
import type { AppDispatch } from '#redux/store';

import { disconnectCloudAccount } from './cloudSync';
import { replaceScheduledReminders } from './reminderDevice';

// Removes every budget and preference kept on this device and starts over.
export async function clearLocalData(dispatch: AppDispatch) {
  // First, so that no automatic backup sends the emptied app over the cloud one.
  disconnectCloudAccount();
  await dispatch(closeBudget()).unwrap();

  const budgets = await send('get-budgets');
  for (const budget of budgets) {
    if (!('id' in budget) || !budget.id) continue;
    const result = await send('delete-budget', { id: budget.id });
    if (result !== 'ok') {
      throw new Error(`Could not delete the budget ${budget.id}.`);
    }
  }

  await replaceScheduledReminders([]);
  localStorage.clear();
  window.location.assign('/');
}
