import type { Page } from '@playwright/test';

import { expect, test } from './fixtures';
import { ConfigurationPage } from './page-models/configuration-page';

test.describe('Mobile Planning Tools', () => {
  let page: Page;

  test.beforeEach(async ({ browser }) => {
    page = await browser.newPage({ viewport: { width: 350, height: 600 } });
    await page.goto('/');
    await new ConfigurationPage(page).createTestFile();
  });

  test.afterEach(async () => {
    await page?.close();
  });

  test('shows each day of the month in the planning calendar', async () => {
    await page.evaluate(async () => {
      const source = await window.$send('account-create', {
        name: 'Calendar checking',
        balance: 100000,
      });
      const target = await window.$send('account-create', { name: 'Savings' });
      const payee = (await window.$send('payees-get')).find(
        item => item.transfer_acct === target,
      );
      if (!payee) throw new Error('Missing transfer payee');
      await window.$send('transactions-batch-update', {
        added: [
          {
            id: crypto.randomUUID(),
            account: source,
            date: '2017-01-03',
            amount: -1234,
            notes: 'Calendar bakery',
          },
          {
            id: crypto.randomUUID(),
            account: source,
            date: '2017-01-04',
            amount: -500,
            payee: payee.id,
          },
        ],
        runTransfers: true,
      });
    });

    await page.goto('/budget?view=timeline');
    const day = page.getByTestId('calendar-day').filter({ hasText: '03 Jan' });
    await day.getByRole('button').first().click();
    await expect(day.getByText('Calendar bakery')).toBeVisible();
    await expect(day).toContainText('12,34');
    // The transfer is not money spent.
    await expect(
      page.getByTestId('calendar-day').filter({ hasText: '04 Jan' }),
    ).toHaveCount(0);
  });

  test('opens the calculator from the settings menu', async () => {
    await page.goto('/settings');
    await page.getByRole('link', { name: 'Financial calculator' }).click();

    await page.getByRole('textbox', { name: 'Total amount' }).fill('1.000,01');
    await page.getByRole('textbox', { name: 'Installments' }).fill('2');
    await expect(page.getByText('500,01')).toBeVisible();

    // The last button stays reachable above the navigation.
    await page.getByRole('button', { name: 'Clear' }).click();
    await expect(
      page.getByRole('textbox', { name: 'Total amount' }),
    ).toHaveValue('0');
  });
});
