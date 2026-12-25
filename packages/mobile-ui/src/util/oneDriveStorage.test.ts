import { beforeEach, describe, expect, it, vi } from 'vitest';

import { oneDrive } from './oneDriveStorage';

vi.mock('@capacitor/core', () => ({
  registerPlugin: () => ({
    getAccessToken: async () => ({ accessToken: 'token' }),
  }),
}));

const calls: { method: string; url: string }[] = [];
let hasFile: boolean;

const open = () =>
  oneDrive.open({
    provider: 'microsoft',
    id: 'user',
    email: 'a@b.com',
    name: 'User',
  });

describe('OneDrive storage', () => {
  beforeEach(() => {
    calls.length = 0;
    hasFile = true;
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: string, init?: RequestInit) => {
        const method = init?.method ?? 'GET';
        calls.push({ method, url: input });
        if (input.endsWith('/createUploadSession')) {
          return Response.json({ uploadUrl: 'https://upload.example' });
        }
        if (method === 'PUT') {
          return Response.json({ id: 'file' });
        }
        if (method === 'DELETE') {
          return new Response(null, { status: 204 });
        }
        return hasFile
          ? Response.json({ id: 'file' })
          : new Response(null, { status: 404 });
      }),
    );
  });

  it('finds no backup in an empty app folder', async () => {
    hasFile = false;
    const session = await open();

    await expect(session.findBackup()).resolves.toBeNull();
  });

  it('makes the file by its path and writes over it by its id', async () => {
    const session = await open();
    const data = new Uint8Array([1, 2, 3]);

    await expect(session.upload(data, null)).resolves.toBe('file');
    await session.upload(data, 'file');

    expect(calls[0].url).toContain(
      '/approot:/MyFinances.zip:/createUploadSession',
    );
    expect(calls[2].url).toContain('/items/file/createUploadSession');
  });

  it('deletes the backup file', async () => {
    const session = await open();

    await session.deleteBackups();

    expect(calls.at(-1)).toEqual({
      method: 'DELETE',
      url: 'https://graph.microsoft.com/v1.0/me/drive/items/file',
    });
  });
});
