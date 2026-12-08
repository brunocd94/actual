import type { Page } from '@playwright/test';

import { expect, test } from './fixtures';
import { ConfigurationPage } from './page-models/configuration-page';

test.describe('Mobile Credit Cards', () => {
  let page: Page;

  test.beforeEach(async ({ browser }) => {
    page = await browser.newPage();
    await page.setViewportSize({ width: 350, height: 600 });
    await page.goto('/');
    await new ConfigurationPage(page).createTestFile();
    await page.goto('/cards');
  });

  test.afterEach(async () => {
    await page?.close();
  });

  test('creates a card and starts a card purchase', async () => {
    await expect(
      page.getByRole('heading', { name: 'Credit cards' }),
    ).toBeVisible();
    await expect(page).toMatchThemeScreenshots();

    await page.getByRole('button', { name: 'Add credit card' }).last().click();
    const dialog = page.getByRole('dialog', { name: 'Add credit card' });
    await expect(dialog).toBeVisible();
    await expect(dialog).toMatchThemeScreenshots();

    await dialog.getByLabel('Card name').fill('Everyday card');
    await dialog.getByLabel('Institution').fill('Bank of America');
    await dialog
      .getByLabel('Payment account')
      .selectOption({ label: 'Bank of America' });
    await dialog.getByLabel('Credit limit').fill('2000');
    await dialog.getByLabel('Closing day').fill('10');
    await dialog.getByLabel('Due day').fill('20');
    await dialog.getByRole('button', { name: 'Done' }).click();

    await expect(page.getByText('Everyday card')).toBeVisible();
    await page.getByRole('button', { name: 'New expense' }).click();
    await expect(page).toHaveURL(/\/transactions\/new\?type=card&card=/);
  });
});
