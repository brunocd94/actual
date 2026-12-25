import type { Page } from '@playwright/test';

import { expect, test } from './fixtures';
import { ConfigurationPage } from './page-models/configuration-page';
import { pickOption } from './page-models/pick-option';

test.describe('Mobile Inconsistencies', () => {
  let page: Page;
  let accountId: string;

  test.beforeEach(async ({ browser }) => {
    page = await browser.newPage({ viewport: { width: 350, height: 600 } });
    await page.goto('/');
    await new ConfigurationPage(page).createTestFile();
    accountId = await page.evaluate(async () => {
      const account = await window.$send('account-create', {
        name: 'Audit checking',
        balance: 1000,
      });
      const purchase = {
        account,
        date: '2016-12-20',
        amount: -4321,
        notes: 'Audit bakery',
      };
      await window.$send('transactions-batch-update', {
        added: [
          { ...purchase, id: crypto.randomUUID() },
          { ...purchase, id: crypto.randomUUID() },
        ],
      });
      return account;
    });
    await page.goto('/settings');
    await page.getByRole('link', { name: 'Inconsistencies' }).click();
  });

  test.afterEach(async () => {
    await page?.close();
  });

  test('lists a duplicate and lets it be dismissed and restored', async () => {
    await page.getByRole('button', { name: /^Duplicates/ }).click();
    const finding = page.getByTestId('finding').filter({
      hasText: 'Audit bakery',
    });
    await expect(finding).toContainText('Duplicate entries');

    await finding.getByRole('button', { name: 'Dismiss' }).click();
    await expect(finding).toHaveCount(0);

    await page.getByRole('button', { name: /^See dismissed/ }).click();
    await finding.getByRole('button', { name: 'Restore' }).click();
    await page.getByRole('button', { name: 'Back to active findings' }).click();

    await finding
      .getByRole('button', { name: /^Open / })
      .first()
      .click();
    await expect(page).toHaveURL(/\/transactions\/[\w-]+$/);
    await expect(
      page.getByRole('textbox', { name: 'Description' }),
    ).toHaveValue('Audit bakery');
  });

  test('compares a balance with the bank', async () => {
    await pickOption(page.getByRole('button', { name: 'Account to check' }), {
      value: accountId,
    });
    const bank = page.getByRole('textbox', { name: 'Balance at the bank' });

    // The bank shows one purchase less, which points at the duplicate.
    await bank.fill('956,79');
    await expect(page.getByRole('status')).toContainText('43,21');
    await expect(
      page.getByRole('button', { name: /Audit bakery/ }),
    ).toHaveCount(2);

    await bank.fill('913,58');
    await expect(page.getByRole('status')).toHaveText('The balances match');
  });
});
