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

  test('shows income by category, adding up to the home total', async () => {
    await page.goto('/home');
    const income = page.getByTestId('home-income');
    await income
      .getByRole('button', { name: 'See income by category' })
      .click();
    await expect(page).toHaveURL(/type=income$/);
    // The home has a chart of its own, still on screen until this one opens.
    await expect(
      page.getByRole('heading', { name: 'Income by category' }),
    ).toBeVisible();
    await expect(page.getByTestId('expense-chart-total')).toHaveCount(1);
    const total = await page.getByTestId('expense-chart-total').innerText();

    await page.goto('/home');
    await expect(page.getByTestId('home-income')).toContainText(total);
  });

  test('opens the charts from the category tables of the planning', async () => {
    await page.goto('/budget?view=evolution');
    const income = page.getByTestId('evolution-income');
    await income.getByRole('button', { name: 'See chart' }).click();
    await expect(page).toHaveURL(/type=income$/);

    await page.goBack();
    const expense = page.getByTestId('evolution-expense');
    await expense.getByRole('button', { name: 'See chart' }).click();
    await expect(page).toHaveURL(/type=expense$/);
    await expect(page.getByTestId('expense-chart-total')).toBeVisible();
  });

  test('matches the home total, counting cards by due date', async () => {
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
    // There is no other way to date the expenses.
    await expect(
      page.getByRole('button', { name: 'Purchase date' }),
    ).toHaveCount(0);

    await page.goto('/home');
    await expect(page.getByTestId('home-expense')).toContainText(dueTotal);
    // The home card draws the same ring.
    await expect(
      page.getByTestId('home-expenses').getByTestId('expense-chart-total'),
    ).toHaveText(dueTotal);
  });
});
