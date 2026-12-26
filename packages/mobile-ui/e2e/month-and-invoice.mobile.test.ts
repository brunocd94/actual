import type { Page } from '@playwright/test';

import { expect, test } from './fixtures';
import { ConfigurationPage } from './page-models/configuration-page';
import { pickOption } from './page-models/pick-option';

test.describe('Mobile selected month and card invoice', () => {
  let page: Page;
  let cardId: string;
  let cardAccountId: string;

  test.beforeEach(async ({ browser }) => {
    page = await browser.newPage({ viewport: { width: 360, height: 740 } });
    await page.goto('/');
    await new ConfigurationPage(page).createTestFile();
    ({ cardId, cardAccountId } = await page.evaluate(async () => {
      const accountId = await window.$send('account-create', {
        name: 'Paying account',
      });
      const cardId = await window.$send('credit-card-create', {
        name: 'Month card',
        accountId,
        limitAmount: 1000000,
        closingDay: 20,
        dueDay: 28,
      });
      const cards = await window.$send('credit-cards-get');
      const cardAccountId =
        cards.find(card => card.id === cardId)?.card_account_id ?? '';
      // Bought on 15 November, in three installments, one in each invoice.
      for (const [index, date] of [
        '2016-11-15',
        '2016-12-20',
        '2017-01-20',
      ].entries()) {
        await window.$send('transaction-add', {
          id: `installment-${index}`,
          account: cardAccountId,
          amount: -10000,
          date,
          notes: `Notebook [installment:note:${index + 1}/3]`,
          cleared: true,
        });
      }
      return { cardId, cardAccountId };
    }));
  });

  test.afterEach(async () => {
    await page?.close();
  });

  const monthButton = () => page.getByRole('button', { name: /^Select month/ });

  test('lists an invoice by the month it falls due and the purchase date', async () => {
    await page.goto(`/accounts/${cardAccountId}`);

    await expect(page).toHaveURL(/invoiceDue=2017-01-28/);
    await expect(monthButton()).toContainText(/january.2017/i);
    // The third installment, listed on the day of the purchase.
    const list = page.getByLabel('Transaction list');
    await expect(list).toContainText('Notebook (3/3)');
    await expect(list).toContainText('15 Nov 16');

    await page.getByRole('button', { name: 'Previous month' }).click();
    await expect(page).toHaveURL(/invoiceDue=2016-12-28/);
    await expect(list).toContainText('Notebook (2/3)');
    await expect(list).not.toContainText('Notebook (3/3)');
  });

  test('keeps one month across the screens', async () => {
    await page.goto(`/accounts/${cardAccountId}`);
    await expect(page).toHaveURL(/invoiceDue=2017-01-28/);
    await page.getByRole('button', { name: 'Previous month' }).click();
    await expect(monthButton()).toContainText(/december.2016/i);

    for (const path of ['/accounts', '/cards', '/expense-chart']) {
      await page.goto(path);
      await expect(monthButton()).toContainText(/december.2016/i);
    }
  });

  test('shows the value of each installment and the month above the planning tabs', async () => {
    await page.goto(
      `/transactions/new?type=card&card=${cardId}&amount=1200.00`,
    );
    await page.getByRole('heading', { name: 'New card expense' }).click();
    await page.locator('label[for="card-installments"]').click();
    const field = page.getByRole('button', { name: 'Installments' });
    await expect(field).toContainText('2 installments of');
    await expect(field).toContainText(/600[.,]00/);
    await pickOption(field, { value: '3' });
    await expect(field).toContainText(/400[.,]00/);

    await page.goto('/budget?view=timeline');
    const month = await monthButton().boundingBox();
    const tab = await page
      .getByRole('button', { name: 'Calendar', exact: true })
      .boundingBox();
    expect(month!.y).toBeLessThan(tab!.y);
  });
});
