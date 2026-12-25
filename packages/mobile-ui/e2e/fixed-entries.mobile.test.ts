import type { Page } from '@playwright/test';

import { expect, test } from './fixtures';
import { ConfigurationPage } from './page-models/configuration-page';
import { pickOption } from './page-models/pick-option';

test.describe('Mobile Fixed Entries', () => {
  let page: Page;
  let accountId: string;

  test.beforeEach(async ({ browser }) => {
    page = await browser.newPage({ viewport: { width: 350, height: 600 } });
    await page.goto('/');
    await new ConfigurationPage(page).createTestFile();
    accountId = await page.evaluate(() =>
      window.$send('account-create', { name: 'Fixed checking' }),
    );
    await page.evaluate(async () => {
      const groupId = await window.$send('category-group-create', {
        name: 'Housing group',
      });
      await window.$send('category-create', { name: 'Housing', groupId });
    });
    await page.goto('/fixed');
  });

  test.afterEach(async () => {
    await page?.close();
  });

  test('creates, confirms and deletes a fixed expense', async () => {
    await page.getByRole('button', { name: 'New fixed entry' }).click();
    await page.getByRole('textbox', { name: 'Description' }).fill('E2E rent');
    await page.getByRole('textbox', { name: 'Amount' }).fill('1234,56');
    await pickOption(page.getByRole('button', { name: 'Account or card' }), {
      value: accountId,
    });
    await pickOption(page.getByRole('button', { name: 'Category' }), {
      index: 0,
    });
    await page.getByRole('button', { name: 'Save' }).click();

    const entry = page.getByTestId('fixed-entry').filter({
      hasText: 'E2E rent',
    });
    await expect(entry).toContainText('Fixed checking');
    await expect(entry).toContainText('1.234,56');

    // Nothing reaches the account until the entry is confirmed.
    const amounts = () =>
      page.evaluate(async id => {
        const { data } = (await window.$query(
          window.$q('transactions').filter({ account: id }).select('amount'),
        )) as { data: Array<{ amount: number }> };
        return data.map(transaction => transaction.amount);
      }, accountId);
    expect(await amounts()).toEqual([]);
    await entry.getByRole('button', { name: 'Post' }).click();
    await expect.poll(amounts).toEqual([-123456]);

    await entry.getByRole('button', { name: /E2E rent/ }).click();
    await page.getByRole('button', { name: 'Delete' }).click();
    await page
      .getByRole('dialog')
      .getByRole('button', { name: 'Delete' })
      .click();
    await expect(entry).toHaveCount(0);
  });

  test('keeps each type in its own tab', async () => {
    await page.getByRole('button', { name: 'Income' }).click();
    await page.getByRole('button', { name: 'New fixed entry' }).click();
    await page.getByRole('textbox', { name: 'Description' }).fill('E2E salary');
    await page.getByRole('textbox', { name: 'Amount' }).fill('5000');
    await pickOption(page.getByRole('button', { name: 'Account or card' }), {
      value: accountId,
    });
    await pickOption(page.getByRole('button', { name: 'Category' }), {
      index: 0,
    });
    await page.getByRole('button', { name: 'Save' }).click();

    await expect(page).toHaveURL(/\/fixed\?tab=income$/);
    await expect(page.getByText('E2E salary')).toBeVisible();
    await page.getByRole('button', { name: 'Expenses' }).click();
    await expect(page.getByText('E2E salary')).toHaveCount(0);
  });
});
