import type { Page } from '@playwright/test';

import { expect, test } from './fixtures';
import { ConfigurationPage } from './page-models/configuration-page';

test.describe('Mobile Move Transactions', () => {
  let page: Page;

  test.beforeEach(async ({ browser }) => {
    page = await browser.newPage({ viewport: { width: 350, height: 600 } });
    await page.goto('/');
    await new ConfigurationPage(page).createTestFile();
  });

  test.afterEach(async () => {
    await page?.close();
  });

  test('moves a transaction from the settings menu, leaving transfers out', async () => {
    const ids = await page.evaluate(async () => {
      const source = await window.$send('account-create', { name: 'Origin' });
      const target = await window.$send('account-create', { name: 'Target' });
      const payee = (await window.$send('payees-get')).find(
        item => item.transfer_acct === target,
      );
      if (!payee) throw new Error('Missing transfer payee');
      const purchase = crypto.randomUUID();
      await window.$send('transactions-batch-update', {
        added: [
          {
            id: purchase,
            account: source,
            date: '2017-01-03',
            amount: -1234,
            notes: 'Move me',
          },
          {
            id: crypto.randomUUID(),
            account: source,
            date: '2017-01-04',
            amount: -500,
            payee: payee.id,
            notes: 'Stay as transfer',
          },
        ],
        runTransfers: true,
      });
      return { purchase, target };
    });

    await page.goto('/settings');
    await page.getByRole('link', { name: 'Move transactions' }).click();

    await expect(page.getByText('Stay as transfer')).toHaveCount(0);
    const row = page.getByRole('button', { name: /Move me/ });
    await expect(row).toContainText('12,34');
    await expect(row).toContainText('03/01/2017 · Origin');
    await row.click();
    await page.getByRole('combobox').selectOption(ids.target);
    await page.getByRole('button', { name: 'Move 1' }).click();
    await expect(row).toHaveCount(0);

    await page.goto(`/accounts/${ids.target}`);
    await expect(page.getByText('Move me')).toBeVisible();
  });

  test('opens the expense chart from the home screen', async () => {
    await page.goto('/home');
    await page.getByRole('button', { name: 'See by category' }).click();
    await expect(page).toHaveURL(/\/expense-chart\?month=\d{4}-\d{2}$/);
    await expect(
      page.getByRole('heading', { name: 'Expenses by category' }),
    ).toBeVisible();
  });
});
