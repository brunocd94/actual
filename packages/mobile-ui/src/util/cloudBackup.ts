// What every cloud backup shares. Signing in and uploading belong to each
// provider; Android sends the waiting copy of any of them with the app closed.
import { registerPlugin } from '@capacitor/core';
import { send } from '@myfinances/core/platform/client/connection';
import { backupLocalPrefKeys } from '@myfinances/core/shared/backup-settings';
import * as Platform from '@myfinances/core/shared/platform';

// Must match the names in CloudProvider.java.
export type CloudProviderName = 'google' | 'microsoft';

type CloudCopy = {
  provider: CloudProviderName;
  // What the provider uses to authorize again, such as an email.
  account: string;
  fileId: string;
  hash: string;
  data: Uint8Array;
  isUploaded: boolean;
};

type CloudBackupStatus = {
  uploadedAt: number;
  uploadedHash?: string;
  error?: string;
};

type CloudBackupPlugin = {
  stage(options: Omit<CloudCopy, 'data'> & { data: string }): Promise<void>;
  status(): Promise<CloudBackupStatus>;
  clear(): Promise<void>;
};

const CloudBackup = registerPlugin<CloudBackupPlugin>('CloudBackup');

// Sent by the background backup when the user has to authorize again.
export const backupAuthorizationError = 'authorization-required';

export function hasBackgroundBackup() {
  return Platform.isNativeMobileApp && Platform.isAndroid;
}

export async function exportBackupData(): Promise<Uint8Array<ArrayBuffer>> {
  const budgets = await send('get-budgets');
  const clientSettings: Record<string, string> = {};
  const keys = [
    'myfinances-mobile-fab-position',
    ...budgets.flatMap(budget =>
      backupLocalPrefKeys.map(key => `${budget.id}-${key}`),
    ),
  ];
  for (const key of keys) {
    const value = localStorage.getItem(key);
    if (value !== null) clientSettings[key] = value;
  }
  return new Uint8Array(await send('export-full-backup', { clientSettings }));
}

export async function getSha256(data: Uint8Array): Promise<string> {
  const buffer = new ArrayBuffer(data.byteLength);
  new Uint8Array(buffer).set(data);
  const digest = await crypto.subtle.digest('SHA-256', buffer);
  return Array.from(new Uint8Array(digest))
    .map(byte => byte.toString(16).padStart(2, '0'))
    .join('');
}

export async function stageCloudCopy({ data, ...copy }: CloudCopy) {
  // The bridge to Android only carries text.
  let binary = '';
  const chunkSize = 32 * 1024;
  for (let start = 0; start < data.length; start += chunkSize) {
    binary += String.fromCharCode(...data.subarray(start, start + chunkSize));
  }
  await CloudBackup.stage({ ...copy, data: btoa(binary) });
}

export async function getCloudBackupStatus(): Promise<CloudBackupStatus> {
  return CloudBackup.status();
}

export async function clearCloudCopy(): Promise<void> {
  if (hasBackgroundBackup()) {
    await CloudBackup.clear();
  }
}
