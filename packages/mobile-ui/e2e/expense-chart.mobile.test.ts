import type { Page } from '@playwright/test';

import { expect, test } from './fixtures';
import { ConfigurationPage } from './page-models/configuration-page';

test.describe('Mobile Expense Chart', () => {
  let page: Page;

  test.beforeEach(async ({ browser }) => {
    page = await browser.newPage({ viewport: { width: 350, height: 600 } });
    await page.goto('/');
    await new ConfigurationPage(page).createTestFile();
    await page.evaluate(async () => {
      const account = await window.$send('account-create', {
        name: 'Chart checking',
      });
      const cardId = await window.$send('credit-card-create', {
        name: 'Chart card',
        accountId: account,
        limitAmount: 100000,
        closingDay: 10,
        dueDay: 20,
      });
      const card = (await window.$send('credit-cards-get')).find(
        item => item.id === cardId,
      );
      if (!card?.card_account_id) throw new Error('Missing card account');
      const groupId = await window.$send('category-group-create', {
        name: 'Chart group',
      });
      const [december, january] = await Promise.all(
        ['Bought in December', 'Bought in January'].map(name =>
          window.$send('category-create', { name, groupId }),
        ),
      );
      await window.$send('transactions-batch-update', {
        added: [
          // Due on January 20.
          {
            id: crypto.randomUUID(),
            account: card.card_account_id,
            date: '2016-12-15',
            amount: -3000,
            category: december,
          },
          // Due on February 20.
          {
            id: crypto.randomUUID(),
            account: card.card_account_id,
            date: '2017-01-15',
            amount: -5000,
            category: january,
          },
        ],
      });
    });
  });

  test.afterEach(async () => {
    await page?.close();
  });

  test('matches the home total by due date and switches to purchase date', async () => {
    await page.goto('/home');
    await page.getByRole('button', { name: 'See by category' }).click();

    const total = page.getByTestId('expense-chart-total');
    // The subcategories show once their category is opened.
    const group = page
      .getByTestId('expense-category')
      .filter({ hasText: 'Chart group' });
    const december = page.getByText('Bought in December');
    const january = page.getByText('Bought in January');

    // Read before a category is selected, which takes the middle of the ring.
    const dueTotal = await total.innerText();
    await group.click();
    await expect(december).toBeVisible();
    await expect(january).toHaveCount(0);

    await page.getByRole('button', { name: 'Purchase date' }).click();
    await group.click();
    await expect(january).toBeVisible();
    await expect(december).toHaveCount(0);

    await page.goto('/home');
    await expect(page.getByTestId('home-expense')).toContainText(dueTotal);
    // The home card draws the same ring.
    await expect(
      page.getByTestId('home-expenses').getByTestId('expense-chart-total'),
    ).toHaveText(dueTotal);
  });
});
