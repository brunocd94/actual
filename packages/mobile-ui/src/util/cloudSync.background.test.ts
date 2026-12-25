import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  disconnectCloudAccount,
  getLastCloudBackupAt,
  stageBackgroundBackup,
  syncBackgroundBackup,
} from './cloudSync';

const cloud = vi.hoisted(() => ({
  clearCloudCopy: vi.fn(),
  exportBackupData: vi.fn(),
  getCloudBackupStatus: vi.fn(),
  getSha256: vi.fn(),
  hasBackgroundBackup: vi.fn(),
  stageCloudCopy: vi.fn(),
}));

vi.mock('./cloudBackup', () => cloud);
vi.mock('@capacitor/core', () => ({ registerPlugin: () => ({}) }));

const storage = new Map<string, string>();
const fileKey = 'myfinances-google-backup:file:google-user';

describe('background Drive backup', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    storage.clear();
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
    cloud.hasBackgroundBackup.mockReturnValue(true);
    cloud.exportBackupData.mockResolvedValue(new Uint8Array([1]));
    cloud.getSha256.mockResolvedValue('hash');
    cloud.clearCloudCopy.mockResolvedValue(undefined);
  });

  it('waits for the app to make the first backup', async () => {
    await stageBackgroundBackup();

    expect(cloud.stageCloudCopy).not.toHaveBeenCalled();
  });

  it('leaves a copy for the file of the first backup', async () => {
    storage.set(fileKey, 'file-id');

    await stageBackgroundBackup();

    expect(cloud.stageCloudCopy).toHaveBeenCalledWith({
      provider: 'google',
      account: 'user@example.com',
      fileId: 'file-id',
      hash: 'hash',
      data: new Uint8Array([1]),
      isUploaded: false,
    });
  });

  it('keeps nothing when the account is disconnected meanwhile', async () => {
    storage.set(fileKey, 'file-id');
    cloud.exportBackupData.mockImplementation(async () => {
      disconnectCloudAccount();
      return new Uint8Array([1]);
    });

    await stageBackgroundBackup();

    expect(cloud.clearCloudCopy).toHaveBeenCalled();
    expect(cloud.stageCloudCopy).not.toHaveBeenCalled();
  });

  it('records what was sent with the app closed', async () => {
    cloud.getCloudBackupStatus.mockResolvedValue({
      uploadedAt: 1000,
      uploadedHash: 'sent',
      error: 'Google Drive upload failed (500).',
    });

    await expect(syncBackgroundBackup()).resolves.toBe(
      'Google Drive upload failed (500).',
    );
    expect(getLastCloudBackupAt()).toBe(1000);
  });
});
