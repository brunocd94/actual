import type { Page } from '@playwright/test';

import { expect, test } from './fixtures';
import { ConfigurationPage } from './page-models/configuration-page';

test.describe('Mobile Schedules', () => {
  let page: Page;

  test.beforeEach(async ({ browser }) => {
    page = await browser.newPage({ viewport: { width: 350, height: 600 } });
    await page.goto('/');
    await new ConfigurationPage(page).createTestFile();
    await page.evaluate(async () => {
      const value = {
        start: '2017-01-10',
        frequency: 'monthly' as const,
        patterns: [],
        skipWeekend: false,
        weekendSolveMode: 'after' as const,
        endMode: 'never' as const,
      };
      await window.$send('schedule/create', {
        schedule: { name: 'E2E internet', posts_transaction: false },
        conditions: [
          { op: 'isapprox', field: 'date', value },
          { op: 'isapprox', field: 'amount', value: -9990 },
        ],
      });
    });
    await page.goto('/schedules');
  });

  test.afterEach(async () => {
    await page?.close();
  });

  test('filters the list and saves an edited schedule', async () => {
    const list = page.getByRole('grid', { name: 'Schedules' });
    const filter = page.getByPlaceholder('Filter schedules…');

    await filter.fill('NonExistentSchedule123456789');
    await expect(list.getByText('E2E internet')).toHaveCount(0);

    await filter.fill('E2E internet');
    await expect(list).toContainText('99,90');
    await list.getByText('E2E internet').click();

    await expect(
      page.getByRole('heading', { name: 'Edit Schedule' }),
    ).toBeVisible();
    await page.getByLabel('Schedule Name').fill('E2E fiber');
    await page.getByRole('button', { name: 'Save' }).click();

    await expect(page).toHaveURL(/\/schedules$/);
    await expect(list.getByText('E2E fiber')).toBeVisible();
  });
});
