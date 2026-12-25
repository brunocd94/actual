import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  backupBudgetToGoogleDrive,
  deleteGoogleDriveBackups,
  getGoogleAccount,
  getLastGoogleDriveBackupAt,
  restoreGoogleDriveBackup,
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

vi.mock('@myfinances/core/platform/client/connection', () => ({ send }));

const storage = new Map<string, string>();
let existingBackupModifiedTime: string | null;
let hasFolder: boolean;

describe('backupBudgetToGoogleDrive', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    storage.clear();
    existingBackupModifiedTime = null;
    hasFolder = false;
    storage.set(
      'myfinances-google-account',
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

    send.mockImplementation(async (name: string) => {
      if (name === 'get-budgets') return [{ id: 'budget-id' }];
      if (name === 'export-full-backup') return new Uint8Array([1, 2, 3]);
      if (name === 'import-full-backup') {
        return {
          budgetIds: { 'budget-id': 'new-id' },
          activeBudgetId: 'budget-id',
          clientSettings: { 'budget-id-ui.accountSort': '"name-asc"' },
        };
      }
      throw new Error(`Unexpected method ${name}`);
    });
    authorizeDrive.mockResolvedValue({ accessToken: 'drive-token' });
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        const method = init?.method ?? 'GET';

        if (method === 'GET') {
          if (url.includes('alt=media')) {
            return new Response(new Uint8Array([1, 2, 3]));
          }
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
              : query.includes('mimeType') && hasFolder
                ? [{ id: 'folder-id', name: 'My Finances Backups' }]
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
        if (method === 'PATCH') {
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
    expect(send).toHaveBeenCalledTimes(4);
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
    send.mockImplementation(async (name: string) => {
      if (name === 'get-budgets') return [{ id: 'budget-id' }];
      throw new Error('backup-too-large');
    });

    await expect(
      backupBudgetToGoogleDrive('budget-id', 'Home budget'),
    ).rejects.toThrow('backup-too-large');

    expect(authorizeDrive).not.toHaveBeenCalled();
    expect(getLastGoogleDriveBackupAt('budget-id')).toBeNull();
  });

  it('reads the Drive modification time for backups made before timestamps were saved', async () => {
    await backupBudgetToGoogleDrive('budget-id', 'Home budget');
    storage.delete(
      'myfinances-google-backup:last:google-user:actual-complete-backup',
    );
    storage.delete('myfinances-google-backup:last:google-user:budget-id');
    existingBackupModifiedTime = '2026-12-05T20:30:00.000Z';

    await expect(
      backupBudgetToGoogleDrive('budget-id', 'Home budget'),
    ).resolves.toBe(false);

    expect(getLastGoogleDriveBackupAt('budget-id')).toBe(
      Date.parse(existingBackupModifiedTime),
    );
  });

  it('restores a full backup and remaps local preferences to new budget IDs', async () => {
    hasFolder = true;
    existingBackupModifiedTime = '2026-12-05T20:30:00.000Z';
    await expect(restoreGoogleDriveBackup()).resolves.toEqual({
      budgetId: 'new-id',
      budgetCount: 1,
    });
    expect(storage.get('new-id-ui.accountSort')).toBe('"name-asc"');
    expect(send).toHaveBeenCalledWith(
      'import-full-backup',
      expect.objectContaining({ buffer: expect.any(ArrayBuffer) }),
    );
  });

  it('restores from the folder used before the app was renamed', async () => {
    hasFolder = true;
    existingBackupModifiedTime = '2026-12-05T20:30:00.000Z';
    const fetchImpl = vi.mocked(fetch).getMockImplementation();
    if (!fetchImpl) throw new Error('Missing fetch mock');
    vi.mocked(fetch).mockImplementation(async (input, init) => {
      const query = new URL(String(input)).searchParams.get('q') ?? '';
      if (query.includes("name = 'My Finances Backups'")) {
        return new Response(JSON.stringify({ files: [] }), { status: 200 });
      }
      return fetchImpl(input, init);
    });

    await expect(restoreGoogleDriveBackup()).resolves.toEqual({
      budgetId: 'new-id',
      budgetCount: 1,
    });
  });

  it('reports a missing backup without importing anything', async () => {
    await expect(restoreGoogleDriveBackup()).rejects.toThrow(
      'No Google Drive backup',
    );
    expect(send).not.toHaveBeenCalled();
  });

  it('does not replace a complete backup before it has been restored on this device', async () => {
    hasFolder = true;
    existingBackupModifiedTime = '2026-12-05T20:30:00.000Z';
    await expect(
      backupBudgetToGoogleDrive('budget-id', 'Home', true),
    ).rejects.toThrow('Restore it before replacing it');
    expect(fetch).not.toHaveBeenCalledWith(
      expect.stringContaining('?uploadType=resumable'),
      expect.anything(),
    );
  });

  it('does not publish an incomplete upload', async () => {
    const fetchImpl = vi.mocked(fetch).getMockImplementation();
    if (!fetchImpl) throw new Error('Missing fetch mock');
    vi.mocked(fetch).mockImplementation(async (input, init) => {
      if (String(input) === 'https://upload.example/session') {
        return new Response(null, { status: 500 });
      }
      return fetchImpl(input, init);
    });
    await expect(
      backupBudgetToGoogleDrive('budget-id', 'Home'),
    ).rejects.toThrow('Google Drive upload failed');
    expect(fetch).not.toHaveBeenCalledWith(
      expect.stringMatching(/drive\/v3\/files\/backup-file-id$/),
      expect.objectContaining({ method: 'PATCH' }),
    );
    expect(getLastGoogleDriveBackupAt('budget-id')).toBeNull();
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

describe('deleteGoogleDriveBackups', () => {
  it('deletes only the app backups and disconnects the account', async () => {
    vi.resetAllMocks();
    const stored = new Map([
      [
        'myfinances-google-account',
        JSON.stringify({ id: 'google-user', email: 'a@b.com', name: 'User' }),
      ],
    ]);
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => stored.get(key) ?? null,
      setItem: (key: string, value: string) => stored.set(key, value),
      removeItem: (key: string) => stored.delete(key),
    });
    authorizeDrive.mockResolvedValue({ accessToken: 'token' });

    const deleted: string[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: URL | string, init?: RequestInit) => {
        const url = new URL(String(input));
        if (init?.method === 'DELETE') {
          deleted.push(url.pathname.split('/').pop() ?? '');
          return new Response(null, { status: 204 });
        }
        const query = url.searchParams.get('q') ?? '';
        if (query.startsWith("name = 'My Finances Backups'")) {
          return Response.json({ files: [{ id: 'folder', name: 'folder' }] });
        }
        if (query.startsWith("'folder' in parents")) {
          return Response.json({
            files: [
              {
                id: 'backup',
                name: 'backup.zip',
                appProperties: { actualBudgetId: 'actual-complete-backup' },
              },
              { id: 'mine', name: 'my-own-file.pdf' },
            ],
          });
        }
        return Response.json({ files: [] });
      }),
    );

    await deleteGoogleDriveBackups();

    // The folder stays because it still holds a file of the user's.
    expect(deleted).toEqual(['backup']);
    expect(getGoogleAccount()).toBeNull();
    vi.unstubAllGlobals();
  });
});
