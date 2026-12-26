import type { Page } from '@playwright/test';

import { expect, test } from './fixtures';
import { ConfigurationPage } from './page-models/configuration-page';
import { pickOption } from './page-models/pick-option';

test.describe('Mobile notifications', () => {
  let page: Page;

  test.beforeEach(async ({ browser }) => {
    page = await browser.newPage({ viewport: { width: 360, height: 740 } });
    await page.goto('/');
    await new ConfigurationPage(page).createTestFile();
  });

  test.afterEach(async () => {
    await page?.close();
  });

  test('chooses what to be warned about, daily or weekly', async () => {
    await page.goto('/settings');
    await page.getByRole('link', { name: 'Notifications' }).click();
    // Nothing is asked until notifications are turned on.
    await expect(page.getByText('What to warn about')).toBeHidden();
    await expect(page.getByText('No notification sent yet.')).toBeVisible();

    await page.locator('label[for="reminders-enabled"]').click();
    for (const category of [
      'Bills due',
      'Card statements',
      'Statement closing',
      'Card limit',
      'Expected income',
    ]) {
      await expect(page.getByText(category, { exact: true })).toBeVisible();
    }

    await pickOption(page.getByRole('button', { name: 'Frequency' }), {
      value: 'weekly',
    });
    await expect(page.getByText('What to warn about')).toBeHidden();
    await pickOption(page.getByRole('button', { name: 'Day of the week' }), {
      value: '5',
    });
    await pickOption(page.getByRole('button', { name: 'Time' }), {
      value: '18:30',
    });

    await page.reload();
    await expect(
      page.getByRole('button', { name: 'Day of the week' }),
    ).toHaveText('Friday');
    await expect(page.getByRole('button', { name: 'Time' })).toHaveText(
      '18:30',
    );
  });

  test('shows the next 7 days opened by the weekly summary', async () => {
    await page.evaluate(async () => {
      const accountId = await window.$send('account-create', {
        name: 'Paying account',
      });
      // Closes 7 days from the date the tests run on, 1 January 2017.
      await window.$send('credit-card-create', {
        name: 'Closing card',
        accountId,
        limitAmount: 100000,
        closingDay: 8,
        dueDay: 20,
      });
    });

    await page.goto('/pending');
    await expect(page.getByText('Due in the next 5 days')).toBeVisible();
    await expect(page.getByTestId('pending-closings')).toBeHidden();

    await page.goto('/pending?days=7');
    await expect(page.getByText('Due in the next 7 days')).toBeVisible();
    await expect(page.getByTestId('pending-closings')).toContainText(
      'Closing card',
    );
  });
});
