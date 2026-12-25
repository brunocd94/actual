import { registerPlugin } from '@capacitor/core';
import { send } from '@myfinances/core/platform/client/connection';
import { backupLocalPrefKeys } from '@myfinances/core/shared/backup-settings';

type GoogleAuthPlugin = {
  signIn(): Promise<{ accessToken: string }>;
  authorizeDrive(options: { email: string }): Promise<{ accessToken: string }>;
};

type GoogleAccount = {
  id: string;
  email: string;
  name: string;
  picture?: string;
};

type GoogleUserInfo = {
  sub: string;
  email: string;
  email_verified: boolean;
  name?: string;
  picture?: string;
};

type DriveFile = {
  id: string;
  name: string;
  modifiedTime?: string;
  appProperties?: Record<string, string>;
};

const GoogleAuth = registerPlugin<GoogleAuthPlugin>('GoogleAuth');
const googleAccountStorageKey = 'myfinances-google-account';
const driveApiUrl = 'https://www.googleapis.com/drive/v3/files';
const driveUploadUrl = 'https://www.googleapis.com/upload/drive/v3/files';
const backupsFolderName = 'MyFinances Backups';
// Backups made before the app was renamed live here and must stay restorable.
const legacyBackupsFolderName = 'Actual Budget Backups';
// The name used before the app was written as one word.
const spacedBackupsFolderName = 'My Finances Backups';
const backupsFolderNames = [
  backupsFolderName,
  spacedBackupsFolderName,
  legacyBackupsFolderName,
];
const fullBackupId = 'actual-complete-backup';
export const existingFullBackupError =
  'A complete backup already exists. Restore it before replacing it.';
let backupOperationInProgress = false;
export const googleDriveBackupUpdatedEvent = 'google-drive-backup-updated';

export async function signInWithGoogle(): Promise<GoogleAccount> {
  const { accessToken } = await GoogleAuth.signIn();
  const response = await fetch(
    'https://openidconnect.googleapis.com/v1/userinfo',
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    },
  );
  if (!response.ok) {
    throw new Error(`Google profile request failed (${response.status}).`);
  }

  const userInfo: unknown = await response.json();
  if (!isGoogleUserInfo(userInfo)) {
    throw new Error('Google did not return a verified email address.');
  }

  const account = {
    id: userInfo.sub,
    email: userInfo.email,
    name: userInfo.name || userInfo.email,
    ...(typeof userInfo.picture === 'string' &&
    userInfo.picture.startsWith('https://')
      ? { picture: userInfo.picture }
      : {}),
  };
  localStorage.setItem(googleAccountStorageKey, JSON.stringify(account));
  dispatchGoogleDriveBackupUpdated();
  return account;
}

export function getGoogleAccount(): GoogleAccount | null {
  const savedAccount = localStorage.getItem(googleAccountStorageKey);
  if (!savedAccount) {
    return null;
  }

  try {
    const account: unknown = JSON.parse(savedAccount);
    if (isGoogleAccount(account)) {
      return account;
    }
  } catch (error) {
    console.error('Failed to read the saved Google account:', error);
  }

  localStorage.removeItem(googleAccountStorageKey);
  return null;
}

export function getLastGoogleDriveBackupAt(_budgetId: string): number | null {
  const account = getGoogleAccount();
  if (!account) {
    return null;
  }

  const value = Number(
    localStorage.getItem(
      `myfinances-google-backup:last:${account.id}:${fullBackupId}`,
    ),
  );
  return Number.isFinite(value) && value > 0 ? value : null;
}

export async function backupBudgetToGoogleDrive(
  _budgetId: string,
  _budgetName: string,
  force = false,
): Promise<boolean> {
  if (backupOperationInProgress) {
    throw new Error('A backup operation is already in progress.');
  }
  backupOperationInProgress = true;
  try {
    return await uploadFullBackup(force);
  } finally {
    backupOperationInProgress = false;
  }
}

async function uploadFullBackup(force: boolean): Promise<boolean> {
  const account = getGoogleAccount();
  if (!account) {
    throw new Error('A Google account is required for Drive backups.');
  }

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
  const data = new Uint8Array(
    await send('export-full-backup', { clientSettings }),
  );
  const hash = await getSha256(data);
  const hashKey = `myfinances-google-backup:${account.id}:${fullBackupId}`;
  const timestampKey = `myfinances-google-backup:last:${account.id}:${fullBackupId}`;
  let accessToken: string | null = null;
  let folderId: string | null = null;
  let backupFile: DriveFile | null = null;

  if (!force && localStorage.getItem(hashKey) === hash) {
    const savedTimestamp = Number(localStorage.getItem(timestampKey));
    if (Number.isFinite(savedTimestamp) && savedTimestamp > 0) {
      return false;
    }

    accessToken = (await GoogleAuth.authorizeDrive({ email: account.email }))
      .accessToken;
    folderId = await getOrCreateBackupsFolder(accessToken);
    backupFile = await findBackupFile(accessToken, folderId, fullBackupId);

    if (backupFile?.modifiedTime) {
      const timestamp = Date.parse(backupFile.modifiedTime);
      if (Number.isFinite(timestamp)) {
        saveGoogleDriveBackupTimestamp(account.id, fullBackupId, timestamp);
        return false;
      }
    }

    if (backupFile) {
      throw new Error(
        'Google Drive did not return the backup modification time.',
      );
    }
  }

  if (!accessToken) {
    accessToken = (await GoogleAuth.authorizeDrive({ email: account.email }))
      .accessToken;
  }
  if (!folderId) {
    folderId = await getOrCreateBackupsFolder(accessToken);
  }
  if (!backupFile) {
    backupFile = await findBackupFile(accessToken, folderId, fullBackupId);
  }
  if (backupFile && !localStorage.getItem(hashKey)) {
    throw new Error(existingFullBackupError);
  }
  const isNewFile = !backupFile;
  const fileId =
    backupFile?.id ??
    (await createBackupFile(
      accessToken,
      folderId,
      'myfinances-incomplete-backup',
      'Backup completo',
    ));

  const sessionResponse = await fetch(
    `${driveUploadUrl}/${encodeURIComponent(fileId)}?uploadType=resumable`,
    {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
        'X-Upload-Content-Type': 'application/zip',
        'X-Upload-Content-Length': String(data.byteLength),
      },
    },
  );
  if (!sessionResponse.ok) {
    throw new Error(`Google Drive upload failed (${sessionResponse.status}).`);
  }
  const uploadUrl = sessionResponse.headers.get('Location');
  if (!uploadUrl) {
    throw new Error('Google Drive did not return an upload URL.');
  }

  const uploadResponse = await fetch(uploadUrl, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/zip' },
    body: new Blob([data], { type: 'application/zip' }),
  });
  if (!uploadResponse.ok) {
    throw new Error(`Google Drive upload failed (${uploadResponse.status}).`);
  }
  if (isNewFile) {
    const publish = await fetch(
      `${driveApiUrl}/${encodeURIComponent(fileId)}`,
      {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          appProperties: { actualBudgetId: fullBackupId },
        }),
      },
    );
    if (!publish.ok) {
      throw new Error(`Google Drive publish failed (${publish.status}).`);
    }
  }

  localStorage.setItem(hashKey, hash);
  saveGoogleDriveBackupTimestamp(account.id, fullBackupId, Date.now());
  return true;
}

export async function restoreGoogleDriveBackup(): Promise<{
  budgetId: string;
  budgetCount: number;
}> {
  if (backupOperationInProgress) {
    throw new Error('A backup operation is already in progress.');
  }
  backupOperationInProgress = true;
  try {
    const account = getGoogleAccount();
    if (!account) {
      throw new Error('A Google account is required for Drive backups.');
    }
    const { accessToken } = await GoogleAuth.authorizeDrive({
      email: account.email,
    });
    const folderId = await findBackupsFolder(accessToken);
    if (!folderId) throw new Error('No Google Drive backup was found.');
    const backup = await findBackupFile(accessToken, folderId, fullBackupId);
    if (!backup) throw new Error('No complete Google Drive backup was found.');
    const response = await fetch(
      `${driveApiUrl}/${encodeURIComponent(backup.id)}?alt=media`,
      {
        headers: { Authorization: `Bearer ${accessToken}` },
      },
    );
    if (!response.ok) {
      throw new Error(`Google Drive download failed (${response.status}).`);
    }
    const buffer = await response.arrayBuffer();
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
      `myfinances-google-backup:${account.id}:${fullBackupId}`,
      await getSha256(new Uint8Array(buffer)),
    );
    return { budgetId, budgetCount: ids.length };
  } finally {
    backupOperationInProgress = false;
  }
}

export function disconnectGoogleAccount() {
  localStorage.removeItem(googleAccountStorageKey);
  dispatchGoogleDriveBackupUpdated();
}

// Permanently deletes the backups this app made, then disconnects the account
// so that the automatic backup does not upload them again.
export async function deleteGoogleDriveBackups(): Promise<void> {
  if (backupOperationInProgress) {
    throw new Error('A backup operation is already in progress.');
  }
  backupOperationInProgress = true;
  try {
    const account = getGoogleAccount() ?? (await signInWithGoogle());
    const { accessToken } = await GoogleAuth.authorizeDrive({
      email: account.email,
    });
    for (const name of backupsFolderNames) {
      const folders = await listDriveFiles(
        accessToken,
        `name = '${escapeDriveQuery(name)}' and mimeType = 'application/vnd.google-apps.folder' and trashed = false`,
      );
      for (const folder of folders) {
        const files = await listDriveFiles(
          accessToken,
          `'${escapeDriveQuery(folder.id)}' in parents`,
        );
        // Anything the user put in the folder themselves stays there.
        const backups = files.filter(
          file => file.appProperties?.actualBudgetId,
        );
        for (const backup of backups) {
          await deleteDriveFile(accessToken, backup.id);
        }
        if (backups.length === files.length) {
          await deleteDriveFile(accessToken, folder.id);
        }
      }
    }
    for (const key of Object.keys(localStorage)) {
      if (key.startsWith('myfinances-google-backup:')) {
        localStorage.removeItem(key);
      }
    }
    disconnectGoogleAccount();
  } finally {
    backupOperationInProgress = false;
  }
}

async function deleteDriveFile(accessToken: string, fileId: string) {
  const response = await fetch(`${driveApiUrl}/${encodeURIComponent(fileId)}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  // Already gone is as good as deleted.
  if (!response.ok && response.status !== 404) {
    throw new Error(`Google Drive delete failed (${response.status}).`);
  }
}

function saveGoogleDriveBackupTimestamp(
  accountId: string,
  budgetId: string,
  timestamp: number,
) {
  localStorage.setItem(
    `myfinances-google-backup:last:${accountId}:${budgetId}`,
    String(timestamp),
  );
  dispatchGoogleDriveBackupUpdated();
}

function dispatchGoogleDriveBackupUpdated() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(googleDriveBackupUpdatedEvent));
  }
}

function isGoogleUserInfo(value: unknown): value is GoogleUserInfo {
  return (
    typeof value === 'object' &&
    value !== null &&
    'sub' in value &&
    typeof value.sub === 'string' &&
    'email' in value &&
    typeof value.email === 'string' &&
    'email_verified' in value &&
    value.email_verified === true
  );
}

function isGoogleAccount(value: unknown): value is GoogleAccount {
  return (
    typeof value === 'object' &&
    value !== null &&
    'id' in value &&
    typeof value.id === 'string' &&
    'email' in value &&
    typeof value.email === 'string' &&
    'name' in value &&
    typeof value.name === 'string' &&
    (!('picture' in value) ||
      (typeof value.picture === 'string' &&
        value.picture.startsWith('https://')))
  );
}

async function getSha256(data: Uint8Array): Promise<string> {
  const buffer = new ArrayBuffer(data.byteLength);
  new Uint8Array(buffer).set(data);
  const digest = await crypto.subtle.digest('SHA-256', buffer);
  return Array.from(new Uint8Array(digest))
    .map(byte => byte.toString(16).padStart(2, '0'))
    .join('');
}

async function findBackupsFolder(accessToken: string): Promise<string | null> {
  for (const name of backupsFolderNames) {
    const query = `name = '${escapeDriveQuery(name)}' and mimeType = 'application/vnd.google-apps.folder' and trashed = false`;
    const folders = await listDriveFiles(accessToken, query);
    if (folders[0]) return folders[0].id;
  }
  return null;
}

async function getOrCreateBackupsFolder(accessToken: string): Promise<string> {
  const folderId = await findBackupsFolder(accessToken);
  if (folderId) return folderId;

  const response = await fetch(`${driveApiUrl}?fields=id,name`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      name: backupsFolderName,
      mimeType: 'application/vnd.google-apps.folder',
    }),
  });
  const folder = await readDriveFile(response);
  return folder.id;
}

async function findBackupFile(
  accessToken: string,
  folderId: string,
  budgetId: string,
): Promise<DriveFile | null> {
  const query = `'${escapeDriveQuery(folderId)}' in parents and appProperties has { key = 'actualBudgetId' and value = '${escapeDriveQuery(budgetId)}' } and trashed = false`;
  const files = await listDriveFiles(accessToken, query);
  return files[0] ?? null;
}

async function createBackupFile(
  accessToken: string,
  folderId: string,
  budgetId: string,
  budgetName: string,
): Promise<string> {
  const safeBudgetName =
    budgetName.replace(/[\\/:*?"<>|]/g, '-').trim() || 'Budget';
  const response = await fetch(`${driveApiUrl}?fields=id,name`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      name: `MyFinances - ${safeBudgetName}.zip`,
      mimeType: 'application/zip',
      parents: [folderId],
      appProperties: { actualBudgetId: budgetId },
    }),
  });
  const file = await readDriveFile(response);
  return file.id;
}

async function listDriveFiles(
  accessToken: string,
  query: string,
): Promise<DriveFile[]> {
  const url = new URL(driveApiUrl);
  url.searchParams.set('q', query);
  url.searchParams.set('spaces', 'drive');
  url.searchParams.set(
    'fields',
    'nextPageToken,files(id,name,modifiedTime,appProperties)',
  );
  url.searchParams.set('orderBy', 'modifiedTime desc');
  url.searchParams.set('pageSize', '100');

  const files: DriveFile[] = [];
  let pageToken: string | undefined;
  do {
    if (pageToken) url.searchParams.set('pageToken', pageToken);
    const response = await fetch(url, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (!response.ok) {
      throw new Error(`Google Drive request failed (${response.status}).`);
    }
    const result: unknown = await response.json();
    if (!isDriveFileList(result)) {
      throw new Error('Google Drive returned an invalid file list.');
    }
    files.push(...result.files);
    pageToken = result.nextPageToken;
  } while (pageToken);
  return files;
}

async function readDriveFile(response: Response): Promise<DriveFile> {
  if (!response.ok) {
    throw new Error(`Google Drive request failed (${response.status}).`);
  }

  const file: unknown = await response.json();
  if (!isDriveFile(file)) {
    throw new Error('Google Drive did not return a file ID.');
  }
  return file;
}

function isDriveFile(value: unknown): value is DriveFile {
  return (
    typeof value === 'object' &&
    value !== null &&
    'id' in value &&
    typeof value.id === 'string' &&
    'name' in value &&
    typeof value.name === 'string' &&
    (!('modifiedTime' in value) || typeof value.modifiedTime === 'string')
  );
}

function isDriveFileList(
  value: unknown,
): value is { files: DriveFile[]; nextPageToken?: string } {
  return (
    typeof value === 'object' &&
    value !== null &&
    'files' in value &&
    Array.isArray(value.files) &&
    value.files.every(isDriveFile) &&
    (!('nextPageToken' in value) || typeof value.nextPageToken === 'string')
  );
}

function escapeDriveQuery(value: string): string {
  return value.replaceAll('\\', '\\\\').replaceAll("'", "\\'");
}
