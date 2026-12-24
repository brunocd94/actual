import type { Page } from '@playwright/test';

import { expect, test } from './fixtures';
import { ConfigurationPage } from './page-models/configuration-page';
import { MobileNavigation } from './page-models/mobile-navigation';
import { MobileTransactionEntryPage } from './page-models/mobile-transaction-entry-page';

test.describe('Mobile Accounts', () => {
  let page: Page;
  let navigation: MobileNavigation;
  let configurationPage: ConfigurationPage;

  test.beforeEach(async ({ browser }, testInfo) => {
    page = await browser.newPage();
    navigation = new MobileNavigation(page);
    configurationPage = new ConfigurationPage(page);

    await page.setViewportSize({
      width: 350,
      height: 600,
    });
    await page.goto('/');
    if (testInfo.tags.includes('@empty-budget')) {
      await configurationPage.startFresh();
    } else {
      await configurationPage.createTestFile();
    }
  });

  test.afterEach(async () => {
    await page?.close();
  });

  test(
    'shows a concise empty account screen',
    { tag: '@empty-budget' },
    async () => {
      await page.getByRole('link', { name: 'Accounts', exact: true }).click();
      const emptyState = page.getByText('Add your first account', {
        exact: true,
      });
      await expect(emptyState).toBeVisible();
      await expect(
        page.getByText(/Accounts hold your transactions/),
      ).toHaveCount(0);
      await expect(
        emptyState.locator('..').getByRole('button', { name: 'Add account' }),
      ).toBeVisible();
      await expect(emptyState.locator('..')).toMatchThemeScreenshots();
    },
  );

  test(
    'shows the monthly cleared balance consistently with home',
    { tag: '@empty-budget' },
    async () => {
      await page.evaluate(async () => {
        const account = await window.$send('account-create', {
          name: 'Checking',
        });
        const savings = await window.$send('account-create', {
          name: 'Savings',
          offBudget: true,
        });
        const excluded = await window.$send('account-create', {
          name: 'Excluded',
          includeInTotal: false,
        });
        const closed = await window.$send('account-create', {
          name: 'Closed',
          closed: true,
        });
        await window.$send('credit-card-create', {
          name: 'Card ledger',
          accountId: account,
          limitAmount: 100000,
          closingDay: 20,
          dueDay: 5,
        });
        const [card] = await window.$send('credit-cards-get');
        if (!card.card_account_id) {
          throw new Error('Expected the credit card ledger account');
        }
        const cardPayee = (await window.$send('payees-get')).find(
          payee => payee.transfer_acct === card.card_account_id,
        );
        if (!cardPayee) {
          throw new Error('Expected the card transfer payee');
        }
        await window.$send('transactions-batch-update', {
          added: [
            {
              id: crypto.randomUUID(),
              account,
              date: '2016-12-31',
              amount: 10000,
              cleared: true,
            },
            {
              id: crypto.randomUUID(),
              account,
              date: '2017-01-03',
              amount: -3000,
              cleared: true,
            },
            {
              id: crypto.randomUUID(),
              account,
              date: '2017-01-05',
              amount: 5000,
              cleared: false,
            },
            {
              id: crypto.randomUUID(),
              account,
              date: '2017-02-01',
              amount: 2000,
              cleared: true,
            },
            {
              id: crypto.randomUUID(),
              account: savings,
              date: '2017-01-01',
              amount: 2000,
              cleared: true,
            },
            {
              id: crypto.randomUUID(),
              account: excluded,
              date: '2017-01-01',
              amount: 30000,
              cleared: true,
            },
            {
              id: crypto.randomUUID(),
              account: closed,
              date: '2017-01-01',
              amount: -9000,
              cleared: true,
            },
            {
              id: crypto.randomUUID(),
              account: card.card_account_id,
              date: '2017-01-01',
              amount: -4000,
              cleared: true,
            },
            {
              id: crypto.randomUUID(),
              account,
              payee: cardPayee.id,
              date: '2017-02-15',
              amount: -1000,
              cleared: false,
            },
          ],
        });
      });

      await page.getByRole('link', { name: 'Accounts', exact: true }).click();
      const summary = page.getByTestId('accounts-summary');
      await expect(summary).toContainText('R$ 90,00');
      await expect(
        page.getByTestId('account-list-item').filter({ hasText: 'Checking' }),
      ).toContainText('R$ 70,00');
      await expect(
        page.getByTestId('account-list-item').filter({ hasText: 'Savings' }),
      ).toContainText('R$ 20,00');
      await expect(
        page.getByTestId('account-list-item').filter({ hasText: 'Excluded' }),
      ).toContainText('R$ 300,00');
      await expect(page.getByText('Card ledger', { exact: true })).toHaveCount(
        0,
      );
      await expect(
        page.getByRole('button', { name: 'Credit cards' }),
      ).toHaveCount(0);
      await expect(summary.getByRole('button')).toHaveCount(0);
      await summary.click();
      await expect(page).toHaveURL(/\/accounts$/);

      await page.getByRole('button', { name: 'Select month' }).click();
      await page
        .locator('[data-month-picker]')
        .getByRole('button', { name: 'February 2017' })
        .click();
      await expect(summary).toContainText('R$ 110,00');
      await expect(
        page
          .getByTestId('account-list-item')
          .filter({ hasText: 'Checking' })
          .getByTestId('account-projected-balance'),
      ).toHaveText('R$ 100,00');
      await page.getByRole('link', { name: 'Home', exact: true }).click();
      await expect(
        page.getByRole('button', { name: 'Select month' }),
      ).toContainText('February/2017');
      await expect(page.getByTestId('home-account-balance')).toContainText(
        'R$ 110,00',
      );
      await expect(page.getByTestId('home-expense')).toContainText('R$ 40,00');
      await page.getByRole('button', { name: 'Select month' }).click();
      await page
        .locator('[data-month-picker]')
        .getByRole('button', { name: 'January 2017' })
        .click();
      await page.getByRole('link', { name: 'Accounts', exact: true }).click();
      await expect(page.getByTestId('accounts-summary')).toContainText(
        'R$ 90,00',
      );
    },
  );

  test('opens the accounts page and asserts on balances', async () => {
    const accountsPage = await navigation.goToAccountsPage();
    await accountsPage.waitFor();

    const account = await accountsPage.getNthAccount(1);

    await expect(account.name).toHaveText('Vanguard 401k');
    await expect(account.balance).toContainText('2.945,00');
    await expect(page).toMatchThemeScreenshots();
  });

  test('opens individual account page and checks that filtering is working', async () => {
    const accountsPage = await navigation.goToAccountsPage();
    await accountsPage.waitFor();

    const accountPage = await accountsPage.openNthAccount(0);
    await accountPage.waitFor();

    await expect(accountPage.heading).toHaveText('Bank of America');
    await expect(accountPage.transactionList).toBeVisible();
    expect(await accountPage.getBalance()).toBeGreaterThan(0);
    await expect(accountPage.noTransactionsMessage).not.toBeVisible();
    await expect(page).toMatchThemeScreenshots();

    await accountPage.searchByText('nothing should be found');
    await expect(accountPage.noTransactionsMessage).toBeVisible();
    await expect(accountPage.transactions).toHaveCount(0);
    await expect(page).toMatchThemeScreenshots();

    await accountPage.clearSearch();
    await expect(accountPage.transactions).not.toHaveCount(0);

    await accountPage.searchByText('Kroger');
    await expect(accountPage.transactions).not.toHaveCount(0);
    await expect(page).toMatchThemeScreenshots();
  });

  test('keeps the search after opening a transaction and going back', async () => {
    const accountsPage = await navigation.goToAccountsPage();
    await accountsPage.waitFor();

    const accountPage = await accountsPage.openNthAccount(0);
    await accountPage.waitFor();

    await accountPage.searchByText('Kroger');
    await expect(page).toHaveURL(/[?&]search=Kroger/);
    // Wait for the filtered list; unfiltered, the first rows are schedules.
    await expect(accountPage.transactions.first()).toContainText('Kroger');
    // The results keep arriving after the first one, so wait for them to settle.
    let searchedCount = 0;
    await expect
      .poll(
        async () => {
          const previous = searchedCount;
          searchedCount = await accountPage.transactions.count();
          return searchedCount === previous;
        },
        { intervals: [1000] },
      )
      .toBe(true);

    await accountPage.transactions.first().click();
    const transactionPage = new MobileTransactionEntryPage(page);
    await transactionPage.waitFor();

    await page.getByRole('button', { name: 'Back', exact: true }).click();
    await accountPage.waitFor();

    await expect(accountPage.searchBox).toHaveValue('Kroger');
    await expect(page).toHaveURL(/[?&]search=Kroger/);
    await expect(accountPage.transactions).toHaveCount(searchedCount);
  });

  test('selects the last search result while the selection bar is shown', async () => {
    const accountsPage = await navigation.goToAccountsPage();
    await accountsPage.waitFor();

    const accountPage = await accountsPage.openNthAccount(0);
    await accountPage.waitFor();

    await accountPage.searchByText('Kroger');
    // Wait until only search results are listed, so the long press does not
    // land on a row that is about to be replaced.
    await expect(
      accountPage.transactions.filter({ hasNotText: 'Kroger' }),
    ).toHaveCount(0);

    await accountPage.longPressTransaction(accountPage.transactions.first());
    await expect(accountPage.selectedCount).toHaveText(
      '1 transaction selected',
    );

    await accountPage.scrollToEndOfList();
    // Forced so the click lands on whatever is on top at the row's centre:
    // the selection bar must not cover the last row.
    await accountPage.transactions.last().click({ force: true });
    await expect(accountPage.selectedCount).toHaveText(
      '2 transactions selected',
    );
  });

  test('reconciles an account', async () => {
    const accountsPage = await navigation.goToAccountsPage();
    await accountsPage.waitFor();

    const accountPage = await accountsPage.openNthAccount(0);
    await accountPage.waitFor();

    await accountPage.startReconciliation('200.00');
    await expect(accountPage.reconcilingBannerDifference).toBeVisible();
    await expect(page).toMatchThemeScreenshots();

    await accountPage.createReconciliationTransaction();
    await expect(accountPage.reconcilingBannerAllReconciled).toBeVisible();
    await expect(page).toMatchThemeScreenshots();

    await accountPage.unclearFirstTransaction();
    await expect(accountPage.reconcilingBannerDifference).toBeVisible();

    await accountPage.clearFirstTransaction();
    await expect(accountPage.reconcilingBannerAllReconciled).toBeVisible();

    await accountPage.lockTransactions();
    await expect(accountPage.reconcilingBanner).not.toBeVisible();

    await page.getByRole('button', { name: 'Back', exact: true }).click();
    await expect(accountsPage.accountList).toBeVisible();
  });
});
