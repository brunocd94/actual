import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  backupBudgetToGoogleDrive,
  getGoogleAccount,
  getLastGoogleDriveBackupAt,
  signInWithGoogle,
} from './googleDriveBackup';

const { authorizeDrive, send, signIn } = vi.hoisted(() => ({
  authorizeDrive: vi.fn(),
  send: vi.fn(),
  signIn: vi.fn(),
}));

vi.mock('@capacitor/core', () => ({
  registerPlugin: () => ({ authorizeDrive, signIn }),
}));

vi.mock('@actual-app/core/platform/client/connection', () => ({ send }));

const storage = new Map<string, string>();
let existingBackupModifiedTime: string | null;

describe('backupBudgetToGoogleDrive', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    storage.clear();
    existingBackupModifiedTime = null;
    storage.set(
      'actual-google-account',
      JSON.stringify({
        id: 'google-user',
        email: 'user@example.com',
        name: 'User',
      }),
    );
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, value: string) => storage.set(key, value),
      removeItem: (key: string) => storage.delete(key),
    });

    send.mockResolvedValue({ data: new Uint8Array([1, 2, 3]) });
    authorizeDrive.mockResolvedValue({ accessToken: 'drive-token' });
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        const method = init?.method ?? 'GET';

        if (method === 'GET') {
          const query = new URL(url).searchParams.get('q') ?? '';
          const files =
            query.includes('actualBudgetId') && existingBackupModifiedTime
              ? [
                  {
                    id: 'existing-backup-file',
                    name: 'Home budget.zip',
                    modifiedTime: existingBackupModifiedTime,
                  },
                ]
              : [];
          return new Response(JSON.stringify({ files }), { status: 200 });
        }
        if (method === 'POST') {
          if (!init?.body) {
            throw new Error('Google Drive request is missing its body.');
          }
          const body = JSON.parse(String(init.body)) as {
            mimeType: string;
          };
          return new Response(
            JSON.stringify({
              id:
                body.mimeType === 'application/vnd.google-apps.folder'
                  ? 'folder-id'
                  : 'backup-file-id',
              name: body.mimeType,
            }),
            { status: 200 },
          );
        }
        if (url.includes('/upload/drive/v3/files/')) {
          return new Response(null, {
            status: 200,
            headers: { Location: 'https://upload.example/session' },
          });
        }
        if (url === 'https://upload.example/session') {
          return new Response(null, { status: 200 });
        }

        throw new Error(`Unexpected Google Drive request: ${method} ${url}`);
      }),
    );
  });

  it('creates a Drive backup once when the exported budget changes', async () => {
    await expect(
      backupBudgetToGoogleDrive('budget-id', 'Home budget'),
    ).resolves.toBe(true);
    const lastBackupAt = getLastGoogleDriveBackupAt('budget-id');
    expect(lastBackupAt).toBeGreaterThan(0);

    await expect(
      backupBudgetToGoogleDrive('budget-id', 'Home budget'),
    ).resolves.toBe(false);
    expect(getLastGoogleDriveBackupAt('budget-id')).toBe(lastBackupAt);

    expect(authorizeDrive).toHaveBeenCalledOnce();
    expect(authorizeDrive).toHaveBeenCalledWith({ email: 'user@example.com' });
    expect(send).toHaveBeenCalledTimes(2);
    expect(fetch).toHaveBeenCalledWith(
      expect.stringContaining('?uploadType=resumable'),
      expect.objectContaining({ method: 'PATCH' }),
    );
    expect(fetch).toHaveBeenCalledWith(
      'https://upload.example/session',
      expect.objectContaining({ method: 'PUT' }),
    );
  });

  it('does not upload a budget that exceeds the safe import size', async () => {
    send.mockResolvedValue({
      data: new Uint8Array([1, 2, 3]),
      warnings: ['exceeds-import-size-limit'],
    });

    await expect(
      backupBudgetToGoogleDrive('budget-id', 'Home budget'),
    ).rejects.toThrow('backup-too-large');

    expect(authorizeDrive).not.toHaveBeenCalled();
    expect(getLastGoogleDriveBackupAt('budget-id')).toBeNull();
  });

  it('reads the Drive modification time for backups made before timestamps were saved', async () => {
    await backupBudgetToGoogleDrive('budget-id', 'Home budget');
    storage.delete('actual-google-backup:last:google-user:budget-id');
    existingBackupModifiedTime = '2026-12-05T20:30:00.000Z';

    await expect(
      backupBudgetToGoogleDrive('budget-id', 'Home budget'),
    ).resolves.toBe(false);

    expect(getLastGoogleDriveBackupAt('budget-id')).toBe(
      Date.parse(existingBackupModifiedTime),
    );
  });

  it('stores the Google profile picture for the connected account', async () => {
    signIn.mockResolvedValue({ accessToken: 'profile-token' });
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            sub: 'google-user',
            email: 'user@example.com',
            email_verified: true,
            name: 'User',
            picture: 'https://example.com/avatar.png',
          }),
        ),
      ),
    );

    await signInWithGoogle();

    expect(getGoogleAccount()?.picture).toBe('https://example.com/avatar.png');
  });
});
