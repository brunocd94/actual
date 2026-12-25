import { registerPlugin } from '@capacitor/core';

import type {
  CloudBackupFile,
  CloudSession,
  CloudStorage,
} from './cloudStorage';

type MicrosoftAuthPlugin = {
  isAvailable(): Promise<{ isAvailable: boolean }>;
  signIn(): Promise<{ accessToken: string }>;
  getAccessToken(): Promise<{ accessToken: string }>;
  signOut(): Promise<void>;
};

const MicrosoftAuth = registerPlugin<MicrosoftAuthPlugin>('MicrosoftAuth');
const graphUrl = 'https://graph.microsoft.com/v1.0';
// The app's own folder, the only one it is allowed to see.
const backupPath = '/me/drive/special/approot:/MyFinances.zip';

// False when this version was built without a Microsoft client id.
export async function isMicrosoftAvailable(): Promise<boolean> {
  try {
    return (await MicrosoftAuth.isAvailable()).isAvailable;
  } catch {
    return false;
  }
}

export const oneDrive: CloudStorage = {
  name: 'OneDrive',

  async signIn() {
    const { accessToken } = await MicrosoftAuth.signIn();
    try {
      const user = await request(accessToken, '/me');
      const email =
        readText(user, 'mail') || readText(user, 'userPrincipalName');
      const id = readText(user, 'id');
      if (!id || !email) {
        throw new Error('Microsoft did not return the account.');
      }
      return { id, email, name: readText(user, 'displayName') || email };
    } catch (error) {
      // Never left holding the session of an account the app does not show.
      await MicrosoftAuth.signOut();
      throw error;
    }
  },

  async open() {
    const { accessToken } = await MicrosoftAuth.getAccessToken();
    return openOneDrive(accessToken);
  },

  async signOut() {
    await MicrosoftAuth.signOut();
  },
};

function openOneDrive(accessToken: string): CloudSession {
  async function findBackup(): Promise<CloudBackupFile | null> {
    const response = await fetch(`${graphUrl}${backupPath}`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (response.status === 404) {
      return null;
    }
    const file: unknown = await readResponse(response);
    const id = readText(file, 'id');
    if (!id) {
      throw new Error('OneDrive did not return a file ID.');
    }
    return { id, modifiedTime: readText(file, 'lastModifiedDateTime') };
  }

  return {
    findBackup,

    async upload(data, fileId) {
      const target = fileId
        ? `/me/drive/items/${encodeURIComponent(fileId)}`
        : `${backupPath}:`;
      const session = await request(
        accessToken,
        `${target}/createUploadSession`,
        { method: 'POST', body: '{}' },
      );
      const uploadUrl = readText(session, 'uploadUrl');
      if (!uploadUrl) {
        throw new Error('OneDrive did not return an upload URL.');
      }
      // The upload URL carries its own authorization.
      const file: unknown = await readResponse(
        await fetch(uploadUrl, {
          method: 'PUT',
          headers: {
            'Content-Range': `bytes 0-${data.length - 1}/${data.length}`,
          },
          body: new Blob([data], { type: 'application/zip' }),
        }),
      );
      const id = readText(file, 'id');
      if (!id) {
        throw new Error('OneDrive did not return a file ID.');
      }
      return id;
    },

    async download(fileId) {
      const file = await request(
        accessToken,
        `/me/drive/items/${encodeURIComponent(fileId)}`,
      );
      // A web view cannot follow the redirect of /content with authorization.
      const url = readText(file, '@microsoft.graph.downloadUrl');
      if (!url) {
        throw new Error('OneDrive did not return a download URL.');
      }
      const response = await fetch(url);
      if (!response.ok) {
        throw new Error(`OneDrive download failed (${response.status}).`);
      }
      return response.arrayBuffer();
    },

    async deleteBackups() {
      const file = await findBackup();
      if (!file) {
        return;
      }
      const response = await fetch(
        `${graphUrl}/me/drive/items/${encodeURIComponent(file.id)}`,
        {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${accessToken}` },
        },
      );
      if (!response.ok && response.status !== 404) {
        throw new Error(`OneDrive delete failed (${response.status}).`);
      }
    },
  };
}

async function request(
  accessToken: string,
  path: string,
  init?: { method: string; body: string },
): Promise<unknown> {
  return readResponse(
    await fetch(`${graphUrl}${path}`, {
      ...init,
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
    }),
  );
}

async function readResponse(response: Response): Promise<unknown> {
  if (!response.ok) {
    throw new Error(`OneDrive request failed (${response.status}).`);
  }
  return response.json();
}

function readText(value: unknown, key: string): string {
  if (typeof value !== 'object' || value === null) {
    return '';
  }
  const field: unknown = Reflect.get(value, key);
  return typeof field === 'string' ? field : '';
}
