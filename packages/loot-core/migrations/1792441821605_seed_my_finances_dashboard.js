import { DEFAULT_DASHBOARD_STATE } from '#shared/dashboard';

const DEFAULT_PAGE_ID = '00000000-0000-4000-8000-000000000001';
const DEFAULT_WIDGET_IDS = [
  '00000000-0000-4000-8000-000000000002',
  '00000000-0000-4000-8000-000000000003',
  '00000000-0000-4000-8000-000000000004',
];

function hasExpectedMeta(actual, expected) {
  const actualMeta = actual ? JSON.parse(actual) : null;
  if (expected?.timeFrame?.mode === 'sliding-window') {
    return (
      actualMeta?.mode === expected.mode &&
      actualMeta?.timeFrame?.mode === expected.timeFrame.mode &&
      actualMeta?.timeFrame?.start === actualMeta?.timeFrame?.end
    );
  }
  return JSON.stringify(actualMeta) === JSON.stringify(expected ?? null);
}

function isDefaultDashboard(widgets) {
  return (
    widgets.length === DEFAULT_DASHBOARD_STATE.length &&
    DEFAULT_DASHBOARD_STATE.every(expected =>
      widgets.some(
        actual =>
          actual.type === expected.type &&
          actual.width === expected.width &&
          actual.height === expected.height &&
          actual.x === expected.x &&
          actual.y === expected.y &&
          hasExpectedMeta(actual.meta, expected.meta),
      ),
    )
  );
}

export default async function runMigration(db) {
  db.transaction(() => {
    const pages = db.runQuery(
      'SELECT id, name FROM dashboard_pages WHERE tombstone = 0 ORDER BY sort_order, id',
      [],
      true,
    );

    if (pages.some(page => page.name === 'Visão geral')) {
      return;
    }

    const mainPage = pages.find(page => page.name === 'Main');
    if (pages.length === 1 && mainPage) {
      const widgets = db.runQuery(
        'SELECT type, width, height, x, y, meta FROM dashboard WHERE dashboard_page_id = ? AND tombstone = 0',
        [mainPage.id],
        true,
      );

      if (isDefaultDashboard(widgets)) {
        db.runQuery('UPDATE dashboard_pages SET name = ? WHERE id = ?', [
          'Visão geral',
          mainPage.id,
        ]);
        return;
      }
    }

    db.runQuery(
      'INSERT INTO dashboard_pages (id, name, sort_order) VALUES (?, ?, ?)',
      [DEFAULT_PAGE_ID, 'Visão geral', 0],
    );

    DEFAULT_DASHBOARD_STATE.forEach((widget, index) => {
      db.runQuery(
        'INSERT INTO dashboard (id, type, width, height, x, y, meta, dashboard_page_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
        [
          DEFAULT_WIDGET_IDS[index],
          widget.type,
          widget.width,
          widget.height,
          widget.x,
          widget.y,
          widget.meta ? JSON.stringify(widget.meta) : null,
          DEFAULT_PAGE_ID,
        ],
      );
    });
  });
}
