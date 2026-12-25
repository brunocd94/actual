// The backup in the cloud the user chose. Only one account is connected at a
// time; each cloud's own calls live in its *Storage file.
import { send } from '@myfinances/core/platform/client/connection';
import { backupLocalPrefKeys } from '@myfinances/core/shared/backup-settings';

import {
  clearCloudCopy,
  exportBackupData,
  getCloudBackupStatus,
  getSha256,
  hasBackgroundBackup,
  stageCloudCopy,
} from './cloudBackup';
import type { CloudProviderName } from './cloudBackup';
import type { CloudAccount, CloudStorage } from './cloudStorage';
import { googleDrive } from './googleDriveStorage';
import { oneDrive } from './oneDriveStorage';

const storages: Record<CloudProviderName, CloudStorage> = {
  google: googleDrive,
  microsoft: oneDrive,
};

// The keys say Google because installed apps already hold data under them.
const accountStorageKey = 'myfinances-google-account';
const storagePrefix = 'myfinances-google-backup';
const fullBackupId = 'actual-complete-backup';

export const existingFullBackupError =
  'A complete backup already exists. Restore it before replacing it.';
export const cloudBackupUpdatedEvent = 'cloud-backup-updated';
let backupOperationInProgress = false;

export function getCloudName(provider?: CloudProviderName): string {
  return storages[provider ?? getCloudAccount()?.provider ?? 'google'].name;
}

export async function signInToCloud(
  provider: CloudProviderName,
): Promise<CloudAccount> {
  const previous = getCloudAccount();
  const account = { ...(await storages[provider].signIn()), provider };
  if (previous && previous.id !== account.id) {
    // The waiting copy belongs to the account being left.
    await clearCloudCopy();
    if (previous.provider !== provider) {
      await storages[previous.provider].signOut();
    }
  }
  localStorage.setItem(accountStorageKey, JSON.stringify(account));
  dispatchCloudBackupUpdated();
  return account;
}

export function getCloudAccount(): CloudAccount | null {
  const savedAccount = localStorage.getItem(accountStorageKey);
  if (!savedAccount) {
    return null;
  }

  try {
    const account: unknown = JSON.parse(savedAccount);
    if (isSavedAccount(account)) {
      // Accounts saved before OneDrive are Google's.
      return { ...account, provider: account.provider ?? 'google' };
    }
  } catch (error) {
    console.error('Failed to read the saved cloud account:', error);
  }

  localStorage.removeItem(accountStorageKey);
  return null;
}

export function getLastCloudBackupAt(): number | null {
  const account = getCloudAccount();
  if (!account) {
    return null;
  }

  const value = Number(localStorage.getItem(getTimestampKey(account.id)));
  return Number.isFinite(value) && value > 0 ? value : null;
}

export async function backupToCloud(force = false): Promise<boolean> {
  return runAlone(() => uploadFullBackup(force));
}

export async function restoreCloudBackup(): Promise<{
  budgetId: string;
  budgetCount: number;
}> {
  return runAlone(async () => {
    const account = requireAccount();
    // The waiting copy is older than what is about to be restored.
    await clearCloudCopy();
    const session = await storages[account.provider].open(account);
    const backup = await session.findBackup();
    if (!backup) {
      throw new Error(`No ${getCloudName()} backup was found.`);
    }
    const buffer = await session.download(backup.id);
    const restored = await send('import-full-backup', { buffer });
    const ids = Object.entries(restored.budgetIds);
    for (const [oldId, newId] of ids) {
      for (const pref of backupLocalPrefKeys) {
        const value = restored.clientSettings[`${oldId}-${pref}`];
        if (value !== undefined) {
          localStorage.setItem(`${newId}-${pref}`, value);
        }
      }
    }
    const fabPosition =
      restored.clientSettings['myfinances-mobile-fab-position'];
    if (fabPosition !== undefined) {
      localStorage.setItem('myfinances-mobile-fab-position', fabPosition);
    }
    const budgetId =
      ids.find(([id]) => id === restored.activeBudgetId)?.[1] ?? ids[0]?.[1];
    if (!budgetId) throw new Error('The backup did not contain a budget.');
    localStorage.setItem(
      getHashKey(account.id),
      await getSha256(new Uint8Array(buffer)),
    );
    localStorage.setItem(getFileKey(account.id), backup.id);
    return { budgetId, budgetCount: ids.length };
  });
}

export async function hasCloudBackup(): Promise<boolean> {
  const account = requireAccount();
  const session = await storages[account.provider].open(account);
  return !!(await session.findBackup());
}

export function disconnectCloudAccount() {
  const account = getCloudAccount();
  localStorage.removeItem(accountStorageKey);
  clearCloudCopy().catch(error => {
    console.error('Failed to stop the background backup:', error);
  });
  if (account) {
    storages[account.provider].signOut().catch(error => {
      console.error('Failed to end the cloud session:', error);
    });
  }
  dispatchCloudBackupUpdated();
}

// Permanently deletes the backups this app made, then disconnects the account
// so that the automatic backup does not upload them again.
export async function deleteCloudBackups(): Promise<void> {
  await runAlone(async () => {
    const account = requireAccount();
    const session = await storages[account.provider].open(account);
    await session.deleteBackups();
    for (const key of [
      getHashKey(account.id),
      getTimestampKey(account.id),
      getFileKey(account.id),
    ]) {
      localStorage.removeItem(key);
    }
    disconnectCloudAccount();
  });
}

// Leaves a current copy for the background backup to send.
export async function stageBackgroundBackup(): Promise<void> {
  const account = getCloudAccount();
  // Without a file of its own the app has not made its first backup yet.
  const fileId = account && localStorage.getItem(getFileKey(account.id));
  if (!hasBackgroundBackup() || !fileId || backupOperationInProgress) {
    return;
  }

  const data = await exportBackupData();
  const hash = await getSha256(data);
  // A restore or a disconnection may have started in the meantime.
  if (backupOperationInProgress || getCloudAccount()?.id !== account.id) {
    return;
  }
  await stageCloudCopy({
    provider: account.provider,
    account: account.email,
    fileId,
    hash,
    data,
    isUploaded: localStorage.getItem(getHashKey(account.id)) === hash,
  });
}

// Brings in what was sent with the app closed, and returns what went wrong.
export async function syncBackgroundBackup(): Promise<string | null> {
  const account = getCloudAccount();
  if (!hasBackgroundBackup() || !account) {
    return null;
  }

  const { uploadedAt, uploadedHash, error } = await getCloudBackupStatus();
  if (uploadedHash && uploadedAt > (getLastCloudBackupAt() ?? 0)) {
    localStorage.setItem(getHashKey(account.id), uploadedHash);
    saveTimestamp(account.id, uploadedAt);
  }
  return error ?? null;
}

async function runAlone<T>(operation: () => Promise<T>): Promise<T> {
  if (backupOperationInProgress) {
    throw new Error('A backup operation is already in progress.');
  }
  backupOperationInProgress = true;
  try {
    return await operation();
  } finally {
    backupOperationInProgress = false;
  }
}

async function uploadFullBackup(force: boolean): Promise<boolean> {
  const account = requireAccount();
  const data = await exportBackupData();
  const hash = await getSha256(data);
  const hashKey = getHashKey(account.id);
  const isUnchanged = !force && localStorage.getItem(hashKey) === hash;
  if (isUnchanged && getLastCloudBackupAt()) {
    return false;
  }

  const session = await storages[account.provider].open(account);
  const backupFile = await session.findBackup();
  if (isUnchanged && backupFile) {
    const timestamp = Date.parse(backupFile.modifiedTime ?? '');
    if (!Number.isFinite(timestamp)) {
      throw new Error(
        `${getCloudName()} did not return the backup modification time.`,
      );
    }
    saveTimestamp(account.id, timestamp);
    return false;
  }
  // Never written over a backup this install has not seen.
  if (backupFile && !localStorage.getItem(hashKey)) {
    throw new Error(existingFullBackupError);
  }

  const fileId = await session.upload(data, backupFile?.id ?? null);
  localStorage.setItem(hashKey, hash);
  localStorage.setItem(getFileKey(account.id), fileId);
  saveTimestamp(account.id, Date.now());
  if (hasBackgroundBackup()) {
    // Replaces an older waiting copy, which would otherwise be sent over this.
    try {
      await stageCloudCopy({
        provider: account.provider,
        account: account.email,
        fileId,
        hash,
        data,
        isUploaded: true,
      });
    } catch (error) {
      console.error('Failed to prepare the background backup:', error);
    }
  }
  return true;
}

function requireAccount(): CloudAccount {
  const account = getCloudAccount();
  if (!account) {
    throw new Error('A cloud account is required for backups.');
  }
  return account;
}

function getHashKey(accountId: string) {
  return `${storagePrefix}:${accountId}:${fullBackupId}`;
}

function getTimestampKey(accountId: string) {
  return `${storagePrefix}:last:${accountId}:${fullBackupId}`;
}

function getFileKey(accountId: string) {
  return `${storagePrefix}:file:${accountId}`;
}

function saveTimestamp(accountId: string, timestamp: number) {
  localStorage.setItem(getTimestampKey(accountId), String(timestamp));
  dispatchCloudBackupUpdated();
}

function dispatchCloudBackupUpdated() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(cloudBackupUpdatedEvent));
  }
}

function isSavedAccount(
  value: unknown,
): value is Omit<CloudAccount, 'provider'> & { provider?: CloudProviderName } {
  return (
    typeof value === 'object' &&
    value !== null &&
    'id' in value &&
    typeof value.id === 'string' &&
    'email' in value &&
    typeof value.email === 'string' &&
    'name' in value &&
    typeof value.name === 'string' &&
    (!('provider' in value) ||
      value.provider === 'google' ||
      value.provider === 'microsoft') &&
    (!('picture' in value) ||
      (typeof value.picture === 'string' &&
        value.picture.startsWith('https://')))
  );
}
