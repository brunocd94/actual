import { v4 as uuidv4 } from 'uuid';

import * as fs from '#platform/server/fs';
import * as sqlite from '#platform/server/sqlite';
import { exportAppConfig, importAppConfig } from '#server/app-config';
import * as cloudStorage from '#server/cloud-storage';
import { exceedsSafeUnzipLimits, safeUnzip, safeZip } from '#server/util/zip';
import {
  backupLocalPrefKeys,
  validateBackupClientSettings,
} from '#shared/backup-settings';
import { DEMO_BUDGET_ID } from '#shared/demo-budget';

type Manifest = {
  version: 1;
  activeBudgetId: string | null;
  budgets: string[];
  clientSettings: Record<string, string>;
};

function parseManifest(value: unknown): Manifest {
  if (
    typeof value !== 'object' ||
    value === null ||
    !('version' in value) ||
    value.version !== 1 ||
    !('activeBudgetId' in value) ||
    (value.activeBudgetId !== null &&
      typeof value.activeBudgetId !== 'string') ||
    !('budgets' in value) ||
    !Array.isArray(value.budgets) ||
    value.budgets.length === 0 ||
    !value.budgets.every(
      id => typeof id === 'string' && /^[a-zA-Z0-9_-]+$/.test(id),
    ) ||
    new Set(value.budgets).size !== value.budgets.length ||
    !('clientSettings' in value) ||
    typeof value.clientSettings !== 'object' ||
    value.clientSettings === null ||
    Array.isArray(value.clientSettings) ||
    !Object.values(value.clientSettings).every(item => typeof item === 'string')
  ) {
    throw new Error('Invalid full backup manifest');
  }
  return {
    version: 1,
    activeBudgetId:
      typeof value.activeBudgetId === 'string' ? value.activeBudgetId : null,
    budgets: value.budgets,
    clientSettings: Object.fromEntries(Object.entries(value.clientSettings)),
  };
}

export async function exportFullBackup(
  activeBudgetId: string | null,
  clientSettings: Record<string, string>,
) {
  const entries: Record<string, Uint8Array> = {};
  const budgets: string[] = [];
  for (const id of await fs.listDir(fs.getDocumentDir())) {
    const dir = fs.join(fs.getDocumentDir(), id);
    const metaPath = fs.join(dir, 'metadata.json');
    if (!(await fs.exists(metaPath))) {
      if (await fs.exists(fs.join(dir, 'db.sqlite'))) {
        throw new Error(`Missing metadata for budget ${id}`);
      }
      continue;
    }
    const metadata = JSON.parse(await fs.readFile(metaPath));
    if (id === DEMO_BUDGET_ID || metadata.isDemo) continue;
    fs.getBudgetDir(id);
    const exported = await cloudStorage.exportBuffer(id);
    if (!exported || exported.warnings.includes('exceeds-import-size-limit')) {
      throw new Error(`Could not export budget ${id}`);
    }
    const budget = safeUnzip(exported.data);
    if (!budget['db.sqlite'] || !budget['metadata.json']) {
      throw new Error(`Incomplete export for budget ${id}`);
    }
    const index = budgets.push(id) - 1;
    entries[`budgets/${index}/db.sqlite`] = budget['db.sqlite'];
    entries[`budgets/${index}/metadata.json`] = budget['metadata.json'];
  }
  if (!budgets.length) throw new Error('No budgets are available to back up');
  const allowedSettings = new Set([
    'myfinances-mobile-fab-position',
    ...budgets.flatMap(id => backupLocalPrefKeys.map(key => `${id}-${key}`)),
  ]);
  const includedSettings = Object.fromEntries(
    Object.entries(clientSettings).filter(([key]) => allowedSettings.has(key)),
  );
  validateBackupClientSettings(includedSettings, budgets);
  entries['app-config.json'] = await exportAppConfig();
  entries['manifest.json'] = Buffer.from(
    JSON.stringify({
      version: 1,
      activeBudgetId,
      budgets,
      clientSettings: includedSettings,
    }),
  );
  const archive = safeZip(entries);
  if (exceedsSafeUnzipLimits(archive, entries)) {
    throw new Error('Full backup exceeds the safe import size');
  }
  return archive;
}

export async function importFullBackup(buffer: ArrayBuffer) {
  const entries = safeUnzip(new Uint8Array(buffer));
  if (!entries['manifest.json'] || !entries['app-config.json']) {
    throw new Error('Incomplete full backup');
  }
  const manifest = parseManifest(
    JSON.parse(Buffer.from(entries['manifest.json']).toString('utf8')),
  );
  validateBackupClientSettings(manifest.clientSettings, manifest.budgets);
  const config: unknown = JSON.parse(
    Buffer.from(entries['app-config.json']).toString('utf8'),
  );
  if (
    typeof config !== 'object' ||
    config === null ||
    !('version' in config) ||
    config.version !== 1 ||
    !('preferences' in config) ||
    typeof config.preferences !== 'object' ||
    config.preferences === null ||
    Array.isArray(config.preferences)
  ) {
    throw new Error('Invalid backup preferences');
  }
  const validated = [];
  for (let index = 0; index < manifest.budgets.length; index++) {
    const data = entries[`budgets/${index}/db.sqlite`];
    const metadataBytes = entries[`budgets/${index}/metadata.json`];
    if (!data || !metadataBytes) throw new Error('Incomplete budget in backup');
    const metadata: unknown = JSON.parse(
      Buffer.from(metadataBytes).toString('utf8'),
    );
    if (
      typeof metadata !== 'object' ||
      metadata === null ||
      Array.isArray(metadata) ||
      !('budgetName' in metadata) ||
      typeof metadata.budgetName !== 'string' ||
      !metadata.budgetName
    ) {
      throw new Error('Invalid budget metadata');
    }
    const db = await sqlite.openDatabase(Buffer.from(data));
    try {
      const result = sqlite.runQuery(db, 'PRAGMA quick_check', [], true);
      if (
        !Array.isArray(result) ||
        result.length !== 1 ||
        typeof result[0] !== 'object' ||
        result[0] === null ||
        !('quick_check' in result[0]) ||
        result[0].quick_check !== 'ok'
      ) {
        throw new Error('Invalid budget database');
      }
      const tables = sqlite.runQuery(
        db,
        "SELECT name FROM sqlite_master WHERE type = 'table' AND name IN ('accounts', 'transactions', 'categories', 'messages_crdt', '__migrations__')",
        [],
        true,
      );
      if (!Array.isArray(tables) || tables.length !== 5) {
        throw new Error('Missing budget database tables');
      }
    } finally {
      sqlite.closeDatabase(db);
    }
    validated.push({ data, metadata });
  }

  const created: string[] = [];
  const ids = new Map<string, string>();
  try {
    for (let index = 0; index < validated.length; index++) {
      const id = uuidv4();
      const dir = fs.getBudgetDir(id);
      if (await fs.exists(dir)) {
        throw new Error('Generated budget ID already exists');
      }
      await fs.mkdir(dir);
      created.push(dir);
      await fs.writeFile(fs.join(dir, 'db.sqlite'), validated[index].data);
      await fs.writeFile(
        fs.join(dir, 'metadata.json'),
        JSON.stringify({
          ...validated[index].metadata,
          id,
          cloudFileId: null,
          groupId: null,
          encryptKeyId: null,
          resetClock: true,
        }),
      );
      ids.set(manifest.budgets[index], id);
    }
    await importAppConfig(entries['app-config.json']);
  } catch (error) {
    const cleanupResults = await Promise.allSettled(
      created.map(dir => fs.removeDirRecursively(dir)),
    );
    const cleanupErrors = cleanupResults.flatMap(result =>
      result.status === 'rejected' ? [result.reason] : [],
    );
    if (cleanupErrors.length) {
      throw new AggregateError(
        [error, ...cleanupErrors],
        'Restore failed and cleanup was incomplete',
      );
    }
    throw error;
  }
  return {
    budgetIds: Object.fromEntries(ids),
    activeBudgetId: manifest.activeBudgetId,
    clientSettings: manifest.clientSettings,
  };
}
