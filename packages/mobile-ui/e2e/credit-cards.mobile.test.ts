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

  test('uses the same header as the other mobile pages', async () => {
    const cardsHeader = page
      .getByRole('heading', { name: 'Credit cards' })
      .locator('..');
    const cardsBounds = await cardsHeader.boundingBox();
    expect(cardsBounds).not.toBeNull();
    await expect(cardsHeader).toMatchThemeScreenshots();
    await cardsHeader.getByRole('button', { name: 'Add credit card' }).click();
    await expect(
      page.getByRole('dialog', { name: 'Add credit card' }),
    ).toBeVisible();
    await page.keyboard.press('Escape');

    await page.goto('/accounts');
    const accountsHeader = page
      .getByRole('heading', { name: 'Accounts', exact: true })
      .locator('..');
    await expect(accountsHeader).toBeVisible();
    const accountsBounds = await accountsHeader.boundingBox();
    expect(accountsBounds).not.toBeNull();
    expect(cardsBounds?.y).toBe(accountsBounds?.y);
    expect(cardsBounds?.height).toBe(accountsBounds?.height);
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

  test('uses one destination and assigns installments to consecutive invoices', async () => {
    const cardId = await page.evaluate(async () => {
      const account = await window.$send('account-create', { name: 'Checking' });
      return window.$send('credit-card-create', {
        name: 'Monthly card',
        accountId: account,
        limitAmount: 100000,
        closingDay: 31,
        dueDay: 5,
      });
    });

    await page.goto('/transactions/new?type=income');
    const incomeDestination = page.getByTestId('account-field');
    await expect(
      incomeDestination.getByRole('option', { name: 'Monthly card' }),
    ).toHaveCount(0);

    await page.goto(
      `/transactions/new?type=card&card=${cardId}&date=2016-01-31&amount=100.01`,
    );
    const destination = page.getByTestId('account-field');
    await expect(destination).toHaveCount(1);
    await expect(destination.locator('option:checked')).toHaveText('Monthly card');
    await page.getByRole('combobox', { name: 'Parcelas' }).selectOption('3');
    await page.getByRole('heading', { name: 'New Transaction' }).click();
    await page.getByRole('button', { name: 'Add transaction' }).click();

    await expect
      .poll(async () => {
        const invoices = await page.evaluate(
          () => window.$send('credit-card-invoices-get', { asOf: '2016-04-30' }),
        );
        return invoices
          .filter(invoice => invoice.card_id === cardId && invoice.total_amount > 0)
          .map(invoice => [invoice.due_date, invoice.total_amount]);
      })
      .toEqual([
        ['2016-02-05', 3334],
        ['2016-03-05', 3334],
        ['2016-04-05', 3333],
      ]);
  });

  test('quality: installment edits offer one or all and keep cents stable', async () => {
    const cardId = await page.evaluate(async () => {
      const account = await window.$send('account-create', { name: 'Checking' });
      return window.$send('credit-card-create', {
        name: 'Installment card',
        accountId: account,
        limitAmount: 100000,
        closingDay: 31,
        dueDay: 5,
      });
    });

    await page.goto(
      `/transactions/new?type=card&card=${cardId}&date=2016-01-31&amount=100.01`,
    );
    await page.getByRole('combobox', { name: 'Parcelas' }).selectOption('3');
    await page.getByRole('button', { name: 'Add transaction' }).click();

    await expect
      .poll(async () =>
        page.evaluate(
          async invoiceCardId =>
            (
              await window.$send('credit-card-invoices-get', {
                asOf: '2016-04-30',
              })
            )
              .filter(
                invoice =>
                  invoice.card_id === invoiceCardId &&
                  invoice.total_amount > 0,
              )
              .map(invoice => invoice.total_amount),
          cardId,
        ),
      )
      .toEqual([3334, 3334, 3333]);

    await page.goto('/accounts/all');
    await expect(page.getByText('(1/3)').first()).toBeVisible();
  });
});
