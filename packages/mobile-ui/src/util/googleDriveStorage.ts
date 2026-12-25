import { registerPlugin } from '@capacitor/core';

import type { CloudSession, CloudStorage } from './cloudStorage';

type GoogleAuthPlugin = {
  signIn(): Promise<{ accessToken: string }>;
  authorizeDrive(options: { email: string }): Promise<{ accessToken: string }>;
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
// Marks the file of the complete backup among the others in the folder.
const fullBackupId = 'actual-complete-backup';

export const googleDrive: CloudStorage = {
  name: 'Google Drive',

  async signIn() {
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

    return {
      id: userInfo.sub,
      email: userInfo.email,
      name: userInfo.name || userInfo.email,
      ...(typeof userInfo.picture === 'string' &&
      userInfo.picture.startsWith('https://')
        ? { picture: userInfo.picture }
        : {}),
    };
  },

  async open(account) {
    const { accessToken } = await GoogleAuth.authorizeDrive({
      email: account.email,
    });
    return openDrive(accessToken);
  },

  // Google keeps no session in the app; signing in asks for the account.
  signOut: () => Promise.resolve(),
};

function openDrive(accessToken: string): CloudSession {
  return {
    async findBackup() {
      const folderId = await findBackupsFolder(accessToken);
      return folderId
        ? findBackupFile(accessToken, folderId, fullBackupId)
        : null;
    },

    async upload(data, existingFileId) {
      const fileId =
        existingFileId ??
        (await createBackupFile(
          accessToken,
          await getOrCreateBackupsFolder(accessToken),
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
        throw new Error(
          `Google Drive upload failed (${sessionResponse.status}).`,
        );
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
        throw new Error(
          `Google Drive upload failed (${uploadResponse.status}).`,
        );
      }
      if (!existingFileId) {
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
      return fileId;
    },

    async download(fileId) {
      const response = await fetch(
        `${driveApiUrl}/${encodeURIComponent(fileId)}?alt=media`,
        { headers: { Authorization: `Bearer ${accessToken}` } },
      );
      if (!response.ok) {
        throw new Error(`Google Drive download failed (${response.status}).`);
      }
      return response.arrayBuffer();
    },

    async deleteBackups() {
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
    },
  };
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
