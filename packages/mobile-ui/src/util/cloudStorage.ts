// What a cloud has to offer for the backup to live in it.
import type { CloudProviderName } from './cloudBackup';

export type CloudAccount = {
  provider: CloudProviderName;
  id: string;
  email: string;
  name: string;
  picture?: string;
};

export type CloudBackupFile = {
  id: string;
  modifiedTime?: string;
};

// Calls against one account, authorized once.
export type CloudSession = {
  findBackup(): Promise<CloudBackupFile | null>;
  // Writes over `fileId`, or makes the file. Returns its id.
  upload(data: Uint8Array<ArrayBuffer>, fileId: string | null): Promise<string>;
  download(fileId: string): Promise<ArrayBuffer>;
  deleteBackups(): Promise<void>;
};

export type CloudStorage = {
  name: string;
  signIn(): Promise<Omit<CloudAccount, 'provider'>>;
  open(account: CloudAccount): Promise<CloudSession>;
  signOut(): Promise<void>;
};
