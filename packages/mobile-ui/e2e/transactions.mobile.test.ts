import type { Page } from '@playwright/test';

import { expect, test } from './fixtures';
import { ConfigurationPage } from './page-models/configuration-page';
import { MobileNavigation } from './page-models/mobile-navigation';

test.describe('Mobile Transactions', () => {
  let page: Page;
  let navigation: MobileNavigation;
  let configurationPage: ConfigurationPage;

  test.beforeEach(async ({ browser }) => {
    page = await browser.newPage();
    navigation = new MobileNavigation(page);
    configurationPage = new ConfigurationPage(page);

    await page.setViewportSize({
      width: 350,
      height: 600,
    });
    await page.goto('/');
    await configurationPage.createTestFile();
  });

  test.afterEach(async () => {
    await page?.close();
  });

  test('mobile account swipe reveals editing without opening transactions', async () => {
    await page.evaluate(async () => {
      await window.$send('account-create', { name: 'Swipe checking' });
    });
    await page.goto('/accounts');
    const row = page
      .getByTestId('account-list-item')
      .filter({ hasText: 'Swipe checking' });
    await expect(row).toBeVisible();
    await row.evaluate(element => {
      const touch = (x: number) =>
        new Touch({ identifier: 1, target: element, clientX: x, clientY: 10 });
      const start = touch(20);
      const end = touch(100);
      element.dispatchEvent(
        new TouchEvent('touchstart', {
          bubbles: true,
          touches: [start],
          changedTouches: [start],
        }),
      );
      element.dispatchEvent(
        new TouchEvent('touchmove', {
          bubbles: true,
          touches: [end],
          changedTouches: [end],
        }),
      );
      element.dispatchEvent(
        new TouchEvent('touchend', { bubbles: true, changedTouches: [end] }),
      );
    });
    await expect(
      page.getByRole('button', { name: /Edit account|Editar conta/i }),
    ).toBeVisible();
    await expect(page).toHaveURL(/\/accounts$/);
  });

  test('mobile expenses show one amount and require a description', async () => {
    const account = await page.evaluate(async () => {
      const id = await window.$send('account-create', {
        name: 'Expense checking',
      });
      const group = await window.$send('category-group-create', {
        name: 'Grupo simples',
        color: '#12bfe8',
        icon: 'wallet',
      });
      await window.$send('category-create', {
        name: 'Mercado simples',
        groupId: group,
      });
      return id;
    });
    await page.goto(`/transactions/new?account=${account}&type=expense`);
    const form = page.getByTestId('transaction-form');
    await expect(form).toBeVisible();
    await expect(
      page.locator('[data-transaction-header-value] input'),
    ).toHaveCount(1);
    await expect(form.locator('input[inputmode="none"]')).toHaveCount(0);
    const description = form.getByRole('textbox', {
      name: /Description|Descrição/i,
    });
    await expect(description).toHaveAttribute('required', '');
    await page
      .getByText(/Nova despesa|New expense/i)
      .first()
      .click();
    await page
      .getByRole('button', { name: /Adicionar despesa|Add expense/i })
      .click();
    await expect(form.getByRole('alert')).toHaveText(/Descrição obrigatória/);
    await description.fill('Mercado');
    await expect(form.getByRole('alert')).toHaveCount(0);
    await form.getByTestId('category-field').click();
    await expect(page.getByText('Grupo simples')).toBeVisible();
    await page.getByRole('button', { name: 'Mercado simples' }).click();
    await expect(form.getByTestId('category-field')).toContainText(
      'Mercado simples',
    );
  });

  test('keeps the last transaction above mobile navigation', async () => {
    const accountId = await page.evaluate(async () => {
      const account = await window.$send('account-create', {
        name: 'Test account',
      });

      const monthKey = '2017-01';
      await window.$send('transactions-batch-update', {
        added: Array.from({ length: 10 }, (_, index) => ({
          id: crypto.randomUUID(),
          account,
          date: `${monthKey}-${String(index + 1).padStart(2, '0')}`,
          amount: -1234,
          notes: index === 0 ? 'Oldest installment' : `Installment ${index}`,
        })),
      });
      return account;
    });
    for (const route of ['/accounts/all', `/accounts/${accountId}`]) {
      await page.goto(route);
      const list = page.getByRole('listbox', { name: 'Transaction list' });
      await expect(list.getByText('Installment 9').first()).toBeVisible();
      expect(
        await list.evaluate(
          element => element.scrollHeight > element.clientHeight,
        ),
      ).toBe(true);
      await list.evaluate(element => {
        element.scrollTop = element.scrollHeight;
      });
      const lastTransaction = list
        .getByRole('option')
        .filter({ hasText: 'Oldest installment' });
      await expect(lastTransaction).toBeVisible();
      const rowBounds = await lastTransaction.boundingBox();
      const navigationBounds = await page
        .getByRole('navigation', { name: 'Main navigation' })
        .boundingBox();
      const addBounds = await page
        .getByRole('button', { name: 'Add transaction', expanded: false })
        .boundingBox();
      if (!rowBounds || !navigationBounds || !addBounds) {
        throw new Error(
          'Expected the transaction and navigation to be visible',
        );
      }
      expect(rowBounds.y + rowBounds.height).toBeLessThanOrEqual(
        Math.min(navigationBounds.y, addBounds.y),
      );
      if (route === '/accounts/all') {
        await expect(list).toMatchThemeScreenshots();
      }
    }
  });

  test('groups card purchases by due date and filters account and category', async () => {
    await page.evaluate(async () => {
      const monthKey = '2017-01';
      const account = await window.$send('account-create', {
        name: 'Monthly checking',
      });
      const group = await window.$send('category-group-create', {
        name: 'Monthly categories',
        color: '#12bfe8',
        icon: 'wallet',
      });
      const food = await window.$send('category-create', {
        name: 'Monthly food',
        groupId: group,
      });
      const travel = await window.$send('category-create', {
        name: 'Monthly travel',
        groupId: group,
      });
      await window.$send('credit-card-create', {
        name: 'Monthly card',
        accountId: account,
        limitAmount: 100000,
        closingDay: 10,
        dueDay: 20,
      });
      const card = (await window.$send('credit-cards-get')).find(
        item => item.name === 'Monthly card',
      );
      if (!card?.card_account_id) throw new Error('Missing credit card ledger');
      const payee = (await window.$send('payees-get')).find(
        item => item.transfer_acct === card.card_account_id,
      );
      if (!payee) throw new Error('Missing card payment payee');
      await window.$send('transactions-batch-update', {
        added: [
          {
            id: crypto.randomUUID(),
            account,
            date: `${monthKey}-03`,
            amount: -900,
            category: food,
            notes: 'Bank food',
          },
          {
            id: crypto.randomUUID(),
            account: card.card_account_id,
            date: `${monthKey}-02`,
            amount: -3000,
            category: food,
            notes: 'Card food',
          },
          {
            id: crypto.randomUUID(),
            account: card.card_account_id,
            date: `${monthKey}-05`,
            amount: -4000,
            category: travel,
            notes: 'Card travel',
          },
          {
            id: crypto.randomUUID(),
            account,
            date: `${monthKey}-20`,
            amount: -2000,
            payee: payee.id,
            notes: 'Card payment',
          },
        ],
      });
    });

    await page.goto('/accounts/all');
    await page
      .getByRole('combobox', { name: 'Account' })
      .selectOption({ label: 'Monthly checking' });
    await expect(page.getByTestId('transactions-balance')).toHaveCount(0);
    await expect(
      page.getByTestId('monthly-transaction-filters'),
    ).toMatchThemeScreenshots();
    const invoice = page.getByTestId('card-invoice-group');
    await expect(invoice).toHaveCount(1);
    await expect(invoice).toContainText('70,00');
    await expect(page.getByText('Card food')).toHaveCount(0);
    await expect(page.getByText('Card payment')).toHaveCount(0);
    await expect(page.getByText('Bank food')).toBeVisible();

    await page
      .getByRole('combobox', { name: 'Category' })
      .selectOption({ label: 'Monthly food' });
    await expect(invoice).toContainText('30,00');
    await invoice.click();
    await expect(page.getByText('Card food')).toBeVisible();
    await expect(page.getByText('Card travel')).toHaveCount(0);
    await expect(page).toHaveURL(/invoiceStart=.*invoiceEnd=/);

    await page.goto('/cards');
    await page
      .getByRole('button', {
        name: 'View credit card Monthly card transactions',
      })
      .click();
    await expect(page.getByText('Card food')).toBeVisible();
    await expect(page.getByText('Card travel')).toBeVisible();
  });

  test('creates a transaction via footer button', async () => {
    const transactionEntryPage = await navigation.goToTransactionEntryPage();
    await expect(page).toMatchThemeScreenshots();

    await expect(transactionEntryPage.header).toHaveText('New Transaction');

    await transactionEntryPage.fillAmount('12.34');
    // Click anywhere to cancel active edit.
    await transactionEntryPage.header.click();
    await transactionEntryPage.fillField(
      page.getByTestId('payee-field'),
      'Kroger',
    );
    await transactionEntryPage.fillField(
      page.getByTestId('category-field'),
      'Clothing',
    );
    await transactionEntryPage.fillField(
      page.getByTestId('account-field'),
      'Ally Savings',
    );
    await expect(page).toMatchThemeScreenshots();

    await transactionEntryPage.createTransaction();
    await expect(page.getByLabel('Transaction list')).toHaveCount(0);
    await expect(page).toMatchThemeScreenshots();
  });

  test('prefills a new transaction with URL search params', async () => {
    const transactionEntryPage = await navigation.goToTransactionEntryPage();
    await page.goto(
      transactionEntryPage.page.url() +
        '?category=Food&amount=23.42&account=HSBC&date=2025-10-31&cleared=true&payee=Kroger&notes=just+a+note',
    );
    const form = page.getByTestId('transaction-form');
    await expect(form.getByPlaceholder('Add a note (optional)')).toHaveValue(
      'just a note',
    );
    await expect(form.getByTestId('category-field')).toHaveText('Food');
    await expect(
      form.getByTestId('account-field').locator('option:checked'),
    ).toHaveText('HSBC');
    await expect(form.locator('input[type="date"]')).toHaveValue('2025-10-31');
    await expect(form.getByRole('checkbox')).toBeChecked();
    await expect(form.getByPlaceholder('#tag')).toBeVisible();
  });

  test('removes the payee from a new transaction', async () => {
    const accountsPage = await navigation.goToAccountsPage();
    const accountPage = await accountsPage.openNthAccount(2);
    const transactionEntryPage = await accountPage.clickCreateTransaction();

    await transactionEntryPage.fillAmount('12.34');
    // Click anywhere to cancel active edit.
    await transactionEntryPage.header.click();
    await transactionEntryPage.fillField(
      page.getByTestId('payee-field'),
      'Kroger',
    );
    await expect(page.getByTestId('payee-field')).toContainText('Kroger');

    // Reopen the payee selector and clear it with the "No payee" option.
    await page.getByTestId('payee-field').click();
    await page.getByRole('button', { name: 'No payee' }).click();
    await expect(page.getByTestId('payee-field')).not.toContainText('Kroger');

    await transactionEntryPage.fillField(
      page.getByTestId('category-field'),
      'Clothing',
    );
    await transactionEntryPage.createTransaction();

    await expect(accountPage.transactions.nth(0)).toHaveText(
      '(No payee)Clothing-12.34',
    );
  });

  test('creates a transaction from `/accounts/:id` page', async () => {
    const accountsPage = await navigation.goToAccountsPage();
    const accountPage = await accountsPage.openNthAccount(2);
    const transactionEntryPage = await accountPage.clickCreateTransaction();

    await expect(transactionEntryPage.header).toHaveText('New Transaction');
    await expect(page).toMatchThemeScreenshots();

    await transactionEntryPage.fillAmount('12.34');
    // Click anywhere to cancel active edit.
    await transactionEntryPage.header.click();
    await transactionEntryPage.fillField(
      page.getByTestId('payee-field'),
      'Kroger',
    );
    await transactionEntryPage.fillField(
      page.getByTestId('category-field'),
      'Clothing',
    );

    await transactionEntryPage.createTransaction();

    await expect(accountPage.transactions.nth(0)).toHaveText(
      'KrogerClothing-12.34',
    );
  });

  test('creates an uncategorized transaction from `/categories/uncategorized` page', async () => {
    // Create uncategorized transaction
    let transactionEntryPage = await navigation.goToTransactionEntryPage();
    await transactionEntryPage.fillAmount('12.35');
    // Click anywhere to cancel active edit.
    await transactionEntryPage.header.click();
    await transactionEntryPage.fillField(
      page.getByTestId('account-field'),
      'Ally Savings',
    );
    await transactionEntryPage.createTransaction();

    const uncategorizedPage = await navigation.goToUncategorizedPage();
    transactionEntryPage = await uncategorizedPage.clickCreateTransaction();

    await expect(transactionEntryPage.header).toHaveText('New Transaction');

    await transactionEntryPage.fillAmount('12.34');
    // Click anywhere to cancel active edit.
    await transactionEntryPage.header.click();
    await transactionEntryPage.fillField(
      page.getByTestId('payee-field'),
      'Kroger',
    );

    await transactionEntryPage.createTransaction();

    await expect(uncategorizedPage.transactions.nth(0)).toHaveText(
      'KrogerUncategorized-12.34',
    );
    await expect(page).toMatchThemeScreenshots();
  });

  test('creates a categorized transaction from `/categories/uncategorized` page', async () => {
    // Create uncategorized transaction
    let transactionEntryPage = await navigation.goToTransactionEntryPage();
    await transactionEntryPage.fillAmount('12.35');
    // Click anywhere to cancel active edit.
    await transactionEntryPage.header.click();
    await transactionEntryPage.fillField(
      page.getByTestId('account-field'),
      'Ally Savings',
    );
    await transactionEntryPage.createTransaction();

    const uncategorizedPage = await navigation.goToUncategorizedPage();
    transactionEntryPage = await uncategorizedPage.clickCreateTransaction();

    await expect(transactionEntryPage.header).toHaveText('New Transaction');

    await transactionEntryPage.fillAmount('12.34');
    // Click anywhere to cancel active edit.
    await transactionEntryPage.header.click();
    await transactionEntryPage.fillField(
      page.getByTestId('payee-field'),
      'Kroger',
    );
    await transactionEntryPage.fillField(
      page.getByTestId('category-field'),
      'Clothing',
    );

    await transactionEntryPage.createTransaction();

    await expect(uncategorizedPage.transactions.nth(0)).toHaveText(
      '(No payee)Uncategorized-12.35',
    );
    await expect(page).toMatchThemeScreenshots();
  });

  test('learns a category rule from new transactions', async () => {
    for (const amount of ['1.00', '2.00', '3.00']) {
      const transactionEntryPage = await navigation.goToTransactionEntryPage();
      await transactionEntryPage.fillAmount(amount);
      // Click anywhere to cancel active edit.
      await transactionEntryPage.header.click();
      await transactionEntryPage.fillField(
        page.getByTestId('payee-field'),
        'Learned Payee',
      );
      await transactionEntryPage.fillField(
        page.getByTestId('category-field'),
        'Clothing',
      );
      await transactionEntryPage.fillField(
        page.getByTestId('account-field'),
        'Ally Savings',
      );
      await transactionEntryPage.createTransaction();
    }

    // The last save is not awaited and the rules page loads rules only on
    // mount, so reload the page until the learned rule shows.
    const rulesPage = await navigation.goToRulesPage();
    await expect(async () => {
      await page.reload();
      await rulesPage.searchFor('Learned Payee');
      await expect(rulesPage.getAllRules()).toHaveCount(1, { timeout: 1000 });
    }).toPass();
    await expect(rulesPage.getNthRule(0)).toContainText('Clothing');
  });
});
