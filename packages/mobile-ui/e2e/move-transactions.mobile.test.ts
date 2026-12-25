import type { Page } from '@playwright/test';

import { expect, test } from './fixtures';
import { ConfigurationPage } from './page-models/configuration-page';
import { pickOption } from './page-models/pick-option';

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
    await pickOption(page.getByRole('button', { name: 'Destination' }), {
      value: ids.target,
    });
    await page.getByRole('button', { name: 'Move 1' }).click();
    await expect(row).toContainText('· Target');

    await page.goto(`/accounts/${ids.target}`);
    await expect(page.getByText('Move me')).toBeVisible();
  });

  test('changes the category of every match, then deletes them', async () => {
    const category = await page.evaluate(async () => {
      const account = await window.$send('account-create', { name: 'Origin' });
      const groups = await window.$send('get-categories');
      const target = groups.list.find(item => item.name === 'Food');
      if (!target) throw new Error('Missing category');
      await window.$send('transactions-batch-update', {
        added: ['First', 'Second'].map(notes => ({
          id: crypto.randomUUID(),
          account,
          date: '2017-01-03',
          amount: -100,
          notes,
        })),
      });
      return target.id;
    });

    await page.goto('/move-transactions');
    const action = page.getByRole('button', { name: 'Action' });
    await pickOption(action, { value: 'category' });
    await pickOption(page.getByRole('button', { name: 'From category' }), {
      value: 'none',
    });
    await page.getByRole('button', { name: 'Select all (2)' }).click();
    await pickOption(page.getByRole('button', { name: 'To category' }), {
      value: category,
    });
    await page.getByRole('button', { name: 'Apply to 2' }).click();
    // Neither is without a category anymore.
    await expect(page.getByText('No transactions to change')).toBeVisible();

    await pickOption(page.getByRole('button', { name: 'From category' }), {
      value: category,
    });
    await pickOption(action, { value: 'delete' });
    // The sample data has purchases of its own in this category.
    await pickOption(
      page.getByRole('button', { name: 'From account' }),
      'Origin',
    );
    await page.getByRole('button', { name: 'Select all (2)' }).click();
    await page.getByRole('button', { name: 'Delete (2)' }).click();
    await page
      .getByRole('dialog')
      .getByRole('button', { name: 'Delete' })
      .click();
    await expect(page.getByText('No transactions to change')).toBeVisible();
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
