import type { Page } from '@playwright/test';

import { expect, test } from './fixtures';
import { ConfigurationPage } from './page-models/configuration-page';
import { pickOption } from './page-models/pick-option';

test.describe('Mobile Credit Cards', () => {
  let page: Page;

  test.beforeEach(async ({ browser }) => {
    page = await browser.newPage();
    await page.setViewportSize({ width: 350, height: 600 });
    await page.goto('/');
    await new ConfigurationPage(page).createTestFile();
    await page.evaluate(async () => {
      const groupId = await window.$send('category-group-create', {
        name: 'Electronics group',
      });
      await window.$send('category-create', { name: 'Electronics', groupId });
    });
    await page.goto('/cards');
    await page.getByRole('heading', { name: 'Credit cards' }).waitFor();
  });

  test.afterEach(async () => {
    await page?.close();
  });

  test('creates a card and starts a refund', async () => {
    await expect(
      page.getByRole('heading', { name: 'Credit cards' }),
    ).toBeVisible();

    await page.getByRole('button', { name: 'Add credit card' }).last().click();
    const dialog = page.getByRole('dialog', { name: 'Add credit card' });
    await expect(dialog).toBeVisible();

    await dialog.getByLabel('Card name').fill('Everyday card');
    await dialog.getByLabel('Institution').fill('Bank of America');
    await pickOption(
      dialog.getByRole('button', { name: 'Payment account' }),
      'Bank of America',
    );
    await dialog.getByLabel('Credit limit').fill('2000');
    await dialog.getByLabel('Closing day').fill('10');
    await dialog.getByLabel('Due day').fill('20');
    await dialog.getByRole('button', { name: 'Done' }).click();

    await expect(page.getByText('Everyday card')).toBeVisible();
    await page.getByRole('button', { name: 'Refund' }).click();
    await expect(page).toHaveURL(/\/transactions\/new\?type=refund&card=/);
  });

  test('uses one destination and assigns installments to consecutive invoices', async () => {
    const cardId = await page.evaluate(async () => {
      const account = await window.$send('account-create', {
        name: 'Checking',
      });
      return window.$send('credit-card-create', {
        name: 'Monthly card',
        accountId: account,
        limitAmount: 100000,
        closingDay: 31,
        dueDay: 5,
      });
    });

    await page.goto('/transactions/new?type=income');
    await page.getByRole('heading', { name: 'New income' }).click();
    await page.getByTestId('account-field').click();
    const sheet = page.getByRole('dialog');
    await expect(
      sheet.getByRole('button', { name: 'Checking', exact: true }),
    ).toBeVisible();
    await expect(
      sheet.getByRole('button', { name: /Monthly card/ }),
    ).toHaveCount(0);

    await page.goto(
      `/transactions/new?type=card&card=${cardId}&date=2016-01-31&amount=100.01`,
    );
    const destination = page.getByTestId('account-field');
    await expect(destination).toHaveCount(1);
    await expect(destination).toContainText('Monthly card');
    await page.getByRole('heading', { name: 'New card expense' }).click();
    await page.locator('label[for="card-installments"]').click();
    await pickOption(page.getByRole('button', { name: 'Installments' }), {
      value: '3',
    });
    // It starts on the open invoice; this old purchase goes back to its own.
    await pickOption(page.getByRole('button', { name: 'Statement' }), {
      value: '2016-01',
    });
    await page.getByRole('textbox', { name: 'Description' }).fill('Laptop');
    await page.getByTestId('category-field').click();
    await page.getByRole('button', { name: 'Electronics' }).click();
    await page.getByRole('button', { name: 'Add card expense' }).click();

    await expect
      .poll(async () => {
        const invoices = await page.evaluate(() =>
          window.$send('credit-card-invoices-get', { asOf: '2016-04-30' }),
        );
        return invoices
          .filter(
            invoice => invoice.card_id === cardId && invoice.total_amount > 0,
          )
          .map(invoice => [invoice.due_date, invoice.total_amount]);
      })
      .toEqual([
        ['2016-02-05', 3333],
        ['2016-03-05', 3333],
        ['2016-04-05', 3335],
      ]);
  });

  test('quality: installment edits offer one or all and keep cents stable', async () => {
    const cardId = await page.evaluate(async () => {
      const account = await window.$send('account-create', {
        name: 'Checking',
      });
      return window.$send('credit-card-create', {
        name: 'Installment card',
        accountId: account,
        limitAmount: 100000,
        closingDay: 31,
        dueDay: 5,
      });
    });

    await page.goto(
      `/transactions/new?type=card&card=${cardId}&date=2017-01-31&amount=100.01&cleared=true`,
    );
    await page.locator('label[for="card-installments"]').click();
    await page.getByRole('heading', { name: 'New card expense' }).click();
    await pickOption(page.getByRole('button', { name: 'Installments' }), {
      value: '3',
    });
    await page.getByRole('textbox', { name: 'Description' }).fill('Laptop');
    await page.getByTestId('category-field').click();
    await page.getByRole('button', { name: 'Electronics' }).click();
    await page.getByRole('button', { name: 'Add card expense' }).click();

    await expect
      .poll(async () =>
        page.evaluate(
          async invoiceCardId =>
            (
              await window.$send('credit-card-invoices-get', {
                asOf: '2017-04-30',
              })
            )
              .filter(
                invoice =>
                  invoice.card_id === invoiceCardId && invoice.total_amount > 0,
              )
              .map(invoice => invoice.total_amount),
          cardId,
        ),
      )
      .toEqual([3333, 3333, 3335]);

    // A card purchase is listed inside the invoice of the month it falls due.
    await page.goto('/accounts/all');
    await page.getByRole('button', { name: /^Select month/ }).click();
    await page
      .locator('[data-month-picker]')
      .getByRole('button', { name: 'February 2017' })
      .click();
    await page.getByTestId('card-invoice-group').click();
    await expect(page.getByText('(1/3)').first()).toBeVisible();
  });
});
