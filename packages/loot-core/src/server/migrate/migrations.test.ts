// @ts-strict-ignore
import * as nativeFs from 'fs';
import * as os from 'os';
import * as path from 'path';

import * as db from '#server/db';
import { DEFAULT_DASHBOARD_STATE } from '#shared/dashboard';

import {
  getAppliedMigrations,
  getMigrationId,
  getMigrationList,
  getPending,
  migrate,
  withMigrationsDir,
} from './migrations';

beforeEach(global.emptyDatabase(true));

const MY_FINANCES_DASHBOARD_MIGRATION =
  '1792441821605_seed_my_finances_dashboard.js';

async function createDashboardTables() {
  db.execQuery(`
    CREATE TABLE dashboard_pages (
      id TEXT PRIMARY KEY,
      name TEXT,
      tombstone INTEGER DEFAULT 0,
      sort_order REAL DEFAULT 1000000000
    );
    CREATE TABLE dashboard (
      id TEXT PRIMARY KEY,
      type TEXT,
      width INTEGER,
      height INTEGER,
      x INTEGER,
      y INTEGER,
      meta TEXT,
      tombstone INTEGER DEFAULT 0,
      dashboard_page_id TEXT
    );
  `);
}

async function runMyFinancesDashboardMigration() {
  const dir = nativeFs.mkdtempSync(
    path.join(os.tmpdir(), 'my-finances-dashboard-migration-'),
  );
  try {
    nativeFs.writeFileSync(path.join(dir, MY_FINANCES_DASHBOARD_MIGRATION), '');
    await withMigrationsDir(dir, async () => {
      await migrate(db.getDatabase());
    });
  } finally {
    nativeFs.rmSync(dir, { recursive: true, force: true });
  }
}

describe('Migrations', () => {
  test('gets the latest migrations', async () => {
    const applied = await getAppliedMigrations(db.getDatabase());
    const available = await getMigrationList(
      __dirname + '/../../mocks/migrations',
    );

    expect(applied.length).toBe(0);
    expect(available).toMatchSnapshot();
    expect(getPending(applied, available)).toMatchSnapshot();
  });

  test('applied migrations are returned in order', async () => {
    const migrationsDir = __dirname + '/../../mocks/migrations';
    return withMigrationsDir(migrationsDir, async () => {
      await migrate(db.getDatabase());

      const migrations = await getAppliedMigrations(db.getDatabase());
      const expected = (await getMigrationList(migrationsDir)).map(
        getMigrationId,
      );
      expect(expected.length).toBeGreaterThan(0);
      expect(migrations).toEqual(expected);
    });
  });

  test('checks if there are unknown migrations', async () => {
    return withMigrationsDir(
      __dirname + '/../../mocks/migrations',
      async () => {
        // Insert a random migration id
        db.runQuery('INSERT INTO __migrations__ (id) VALUES (1000)');

        try {
          await migrate(db.getDatabase());
        } catch (e) {
          expect(e.message).toBe('out-of-sync-migrations');
          return;
        }
        expect('should never reach here').toBe(null);
      },
    );
  });

  test('tolerates migrations applied by a newer version of the app', async () => {
    return withMigrationsDir(
      __dirname + '/../../mocks/migrations',
      async () => {
        await migrate(db.getDatabase());

        // Simulate a migration applied by a newer version of the app
        // (its id is newer than anything this version knows about)
        db.runQuery('INSERT INTO __migrations__ (id) VALUES (9999999999999)');

        // Should not throw
        await migrate(db.getDatabase());

        const applied = await getAppliedMigrations(db.getDatabase());
        expect(applied).toContain(9999999999999);
      },
    );
  });

  test('rejects a newer unknown migration when a known one is missing', async () => {
    return withMigrationsDir(
      __dirname + '/../../mocks/migrations',
      async () => {
        // A database that skipped known migrations but somehow contains
        // one from a newer version — impossible via any legitimate flow
        // (append-only migrations mean the newer version knew ours too),
        // so it must be treated as corrupt, not migrated further
        db.runQuery('INSERT INTO __migrations__ (id) VALUES (1508717984291)');
        db.runQuery('INSERT INTO __migrations__ (id) VALUES (9999999999999)');

        await expect(migrate(db.getDatabase())).rejects.toThrow(
          'out-of-sync-migrations',
        );
      },
    );
  });

  test('applies a pending migration whose id sorts below an applied one', async () => {
    const dir = nativeFs.mkdtempSync(
      path.join(os.tmpdir(), 'interleaved-migrations-'),
    );
    try {
      nativeFs.writeFileSync(
        path.join(dir, '1790000000001_a.sql'),
        'CREATE TABLE interleave_a (id TEXT PRIMARY KEY);',
      );
      nativeFs.writeFileSync(
        path.join(dir, '1790000000003_c.sql'),
        'CREATE TABLE interleave_c (id TEXT PRIMARY KEY);',
      );
      await withMigrationsDir(dir, async () => {
        await migrate(db.getDatabase());
      });

      // A later release ships a migration authored earlier: its id
      // sorts between two already-applied ones. The upgrade must treat
      // it as pending, not as an out-of-sync database.
      nativeFs.writeFileSync(
        path.join(dir, '1790000000002_b.sql'),
        'CREATE TABLE interleave_b (id TEXT PRIMARY KEY);',
      );
      await withMigrationsDir(dir, async () => {
        await migrate(db.getDatabase());
      });

      const applied = await getAppliedMigrations(db.getDatabase());
      expect(applied).toContain(1790000000002);
      const desc = await db.first<{ name: string }>(
        "SELECT name FROM sqlite_master WHERE name = 'interleave_b'",
      );
      expect(desc?.name).toBe('interleave_b');
    } finally {
      nativeFs.rmSync(dir, { recursive: true, force: true });
    }
  });

  test('rejects a migrated database when no migrations exist on disk', async () => {
    await withMigrationsDir(__dirname + '/../../mocks/migrations', async () => {
      await migrate(db.getDatabase());
    });

    // An empty migrations directory — a broken install must not pass
    // validation just because every applied id looks unknown
    const dir = nativeFs.mkdtempSync(
      path.join(os.tmpdir(), 'empty-migrations-'),
    );
    try {
      await withMigrationsDir(dir, async () => {
        await expect(migrate(db.getDatabase())).rejects.toThrow(
          'out-of-sync-migrations',
        );
      });
    } finally {
      nativeFs.rmSync(dir, { recursive: true, force: true });
    }
  });

  test('app runs database migrations', async () => {
    return withMigrationsDir(
      __dirname + '/../../mocks/migrations',
      async () => {
        let desc = await db.first<{ sql: string }>(
          "SELECT * FROM sqlite_master WHERE name = 'poop'",
        );
        expect(desc).toBe(null);

        await migrate(db.getDatabase());

        desc = await db.first<{ sql: string }>(
          "SELECT * FROM sqlite_master WHERE name = 'poop'",
        );
        expect(desc).toBeDefined();
        expect(desc.sql.indexOf('is_income')).toBe(-1);
        expect(desc.sql.indexOf('is_expense')).not.toBe(-1);
      },
    );
  });

  test('adds a new home dashboard without replacing existing widgets', async () => {
    await createDashboardTables();
    db.runQuery(
      'INSERT INTO dashboard_pages (id, name, sort_order) VALUES (?, ?, ?)',
      ['legacy-page', 'Main', 16384],
    );
    db.runQuery(
      'INSERT INTO dashboard (id, type, width, height, x, y, meta, dashboard_page_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      [
        'legacy-widget',
        'markdown-card',
        4,
        2,
        0,
        0,
        JSON.stringify({ content: 'Keep my dashboard' }),
        'legacy-page',
      ],
    );

    await runMyFinancesDashboardMigration();

    const pages = await db.all<{ id: string; name: string }>(
      'SELECT id, name FROM dashboard_pages ORDER BY sort_order, id',
    );
    expect(pages.map(page => page.name)).toEqual(['Visão geral', 'Main']);

    const legacyWidget = await db.first<{ meta: string }>(
      'SELECT meta FROM dashboard WHERE id = ?',
      ['legacy-widget'],
    );
    expect(JSON.parse(legacyWidget.meta)).toEqual({
      content: 'Keep my dashboard',
    });

    const homeWidgets = await db.all<{ type: string }>(
      'SELECT type FROM dashboard WHERE dashboard_page_id = ? ORDER BY y, x',
      ['00000000-0000-4000-8000-000000000001'],
    );
    expect(homeWidgets.map(widget => widget.type)).toEqual(
      DEFAULT_DASHBOARD_STATE.map(widget => widget.type),
    );
  });

  test('renames an untouched default dashboard instead of duplicating it', async () => {
    await createDashboardTables();
    db.runQuery(
      'INSERT INTO dashboard_pages (id, name, sort_order) VALUES (?, ?, ?)',
      ['default-page', 'Main', 16384],
    );
    DEFAULT_DASHBOARD_STATE.forEach((widget, index) => {
      db.runQuery(
        'INSERT INTO dashboard (id, type, width, height, x, y, meta, dashboard_page_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
        [
          `default-widget-${index}`,
          widget.type,
          widget.width,
          widget.height,
          widget.x,
          widget.y,
          widget.meta ? JSON.stringify(widget.meta) : null,
          'default-page',
        ],
      );
    });

    await runMyFinancesDashboardMigration();

    const pages = await db.all<{ id: string; name: string }>(
      'SELECT id, name FROM dashboard_pages',
    );
    expect(pages).toEqual([{ id: 'default-page', name: 'Visão geral' }]);
  });
});
