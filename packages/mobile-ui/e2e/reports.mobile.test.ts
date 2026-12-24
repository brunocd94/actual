import type { Page } from '@playwright/test';

import { expect, test } from './fixtures';
import { ConfigurationPage } from './page-models/configuration-page';
import { Navigation } from './page-models/navigation';

test.describe('Mobile Reports', () => {
  let page: Page;
  let navigation: Navigation;
  let configurationPage: ConfigurationPage;

  test.beforeEach(async ({ browser }, testInfo) => {
    page = await browser.newPage();
    navigation = new Navigation(page);
    configurationPage = new ConfigurationPage(page);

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
    'shows monthly income and expenses by cleared status',
    { tag: '@empty-budget' },
    async () => {
      await page.setViewportSize({ width: 350, height: 700 });
      const account = await page.evaluate(async () => {
        const account = await window.$send('account-create', {
          name: 'Summary account',
        });
        const offBudgetAccount = await window.$send('account-create', {
          name: 'Off budget account',
          offBudget: true,
        });
        await window.$send('transactions-batch-update', {
          added: [
            {
              id: crypto.randomUUID(),
              account,
              date: '2017-01-02',
              amount: 10000,
              cleared: true,
            },
            {
              id: crypto.randomUUID(),
              account,
              date: '2017-01-03',
              amount: 2500,
              cleared: false,
            },
            {
              id: crypto.randomUUID(),
              account,
              date: '2017-01-04',
              amount: -3000,
              cleared: true,
            },
            {
              id: crypto.randomUUID(),
              account,
              date: '2017-01-05',
              amount: -400,
              cleared: false,
            },
            {
              id: crypto.randomUUID(),
              account,
              date: '2017-02-01',
              amount: 99900,
              cleared: true,
            },
            {
              id: crypto.randomUUID(),
              account: offBudgetAccount,
              date: '2017-01-05',
              amount: 88800,
              cleared: true,
            },
          ],
        });
        return account;
      });
      await page.goto('/home');

      const summary = page.getByTestId('home-summary');
      await expect(summary).toContainText('R$ 125,00');
      await expect(summary).toContainText('R$ 100,00');
      await expect(summary).toContainText('R$ 25,00');
      await expect(summary).toContainText('R$ 34,00');
      await expect(summary).toContainText('R$ 30,00');
      await expect(summary).toContainText('R$ 4,00');
      await expect(summary).not.toContainText('999,00');
      // Off budget accounts are listed on the card but stay out of the totals.
      for (const id of [
        'home-account-balance',
        'home-income',
        'home-expense',
      ]) {
        await expect(page.getByTestId(id)).not.toContainText('888,00');
      }
      await expect(
        page.getByRole('button', { name: 'Settings', exact: true }),
      ).toBeVisible();
      await expect(
        page.getByRole('button', { name: 'Google account' }),
      ).toBeVisible();
      await expect(
        page
          .getByRole('heading')
          .filter({
            has: page.getByRole('button', { name: 'Select month' }),
          })
          .locator('..'),
      ).toMatchThemeScreenshots();
      await expect(summary).toMatchThemeScreenshots();

      await page.evaluate(async accountId => {
        await window.$send('transactions-batch-update', {
          added: [
            {
              id: crypto.randomUUID(),
              account: accountId,
              date: '2017-01-06',
              amount: 500,
              cleared: true,
            },
          ],
        });
      }, account);
      await expect(summary).toContainText('130,00');
      await expect(summary).toContainText('105,00');

      await page.route('https://example.test/avatar.svg', route =>
        route.fulfill({
          contentType: 'image/svg+xml',
          body: '<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"></svg>',
        }),
      );
      await page.evaluate(() => {
        localStorage.setItem(
          'actual-google-account',
          JSON.stringify({
            id: 'test-user',
            email: 'test@example.test',
            name: 'Test',
            picture: 'https://example.test/avatar.svg',
          }),
        );
        window.dispatchEvent(new Event('google-drive-backup-updated'));
      });
      const accountButton = page.getByRole('button', {
        name: 'Google account',
      });
      await expect(accountButton.locator('img')).toHaveAttribute(
        'src',
        'https://example.test/avatar.svg',
      );
      await accountButton.click();
      await expect(page).toHaveURL(/\/settings\/google-drive$/);
    },
  );

  test(
    'shows the cleared account balance through the end of the month',
    { tag: '@empty-budget' },
    async () => {
      await page.setViewportSize({ width: 350, height: 700 });
      const account = await page.evaluate(async () => {
        const active = await window.$send('account-create', { name: 'Active' });
        const offBudget = await window.$send('account-create', {
          name: 'Off budget',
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
        await window.$send('transactions-batch-update', {
          added: [
            {
              id: crypto.randomUUID(),
              account: active,
              date: '2016-12-31',
              amount: 10000,
              cleared: true,
            },
            {
              id: crypto.randomUUID(),
              account: active,
              date: '2017-01-01',
              amount: -3000,
              cleared: true,
            },
            {
              id: crypto.randomUUID(),
              account: active,
              date: '2017-01-01',
              amount: 5000,
              cleared: false,
            },
            {
              id: crypto.randomUUID(),
              account: active,
              date: '2017-01-02',
              amount: 70000,
              cleared: true,
            },
            {
              id: crypto.randomUUID(),
              account: offBudget,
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
          ],
        });
        return active;
      });

      await page.goto('/home');
      const balance = page.getByTestId('home-account-balance');
      await expect(balance).toContainText('790,00');

      await page.evaluate(async accountId => {
        await window.$send('transactions-batch-update', {
          added: [
            {
              id: crypto.randomUUID(),
              account: accountId,
              date: '2017-01-01',
              amount: -100000,
              cleared: true,
            },
          ],
        });
      }, account);
      await expect(balance).toContainText('-R$ 210,00');
    },
  );

  test('uses the configured currency for home totals', async () => {
    await page.evaluate(() =>
      window.$send('preferences/save', {
        id: 'defaultCurrencyCode',
        value: 'EUR',
      }),
    );
    await page.goto('/home');
    await page.reload();

    const summary = page.getByTestId('home-summary');
    await expect(summary.getByTestId('home-account-balance')).toContainText(
      '€',
    );
    await expect(summary.getByTestId('home-income')).toContainText('€');
    await expect(summary.getByTestId('home-expense')).toContainText('€');
    await expect(summary).not.toContainText('R$');
  });

  test(
    'updates the balance and monthly totals when selecting another month and year',
    { tag: '@empty-budget' },
    async () => {
      await page.setViewportSize({ width: 350, height: 700 });
      await page.evaluate(async () => {
        const account = await window.$send('account-create', {
          name: 'Monthly summary',
        });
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
              date: '2017-01-02',
              amount: 2000,
              cleared: true,
            },
            {
              id: crypto.randomUUID(),
              account,
              date: '2017-01-03',
              amount: -300,
              cleared: false,
            },
            {
              id: crypto.randomUUID(),
              account,
              date: '2017-02-28',
              amount: -4000,
              cleared: true,
            },
            {
              id: crypto.randomUUID(),
              account,
              date: '2017-02-28',
              amount: 500,
              cleared: false,
            },
            {
              id: crypto.randomUUID(),
              account,
              date: '2017-03-01',
              amount: 90000,
              cleared: true,
            },
          ],
        });
      });
      await page.goto('/home');

      const picker = page.getByRole('button', { name: 'Select month' });
      const balance = page.getByTestId('home-account-balance');
      const income = page.getByTestId('home-income');
      const expense = page.getByTestId('home-expense');
      await expect(picker).toContainText('January/2017');
      await expect(balance).toContainText('120,00');
      await expect(income).toContainText('20,00');
      await expect(expense).toContainText('3,00');
      await expect(expense).toContainText('UnclearedR$ 3,00');

      await picker.click();
      await page.getByRole('button', { name: 'Previous', exact: true }).click();
      await page.getByRole('button', { name: 'December 2016' }).click();
      await expect(picker).toContainText('December/2016');
      await expect(balance).toContainText('100,00');
      await expect(income).toContainText('100,00');
      await expect(expense).not.toContainText('3,00');

      await picker.click();
      await page.getByRole('button', { name: 'Next', exact: true }).click();
      await page.getByRole('button', { name: 'February 2017' }).click();
      await expect(picker).toContainText('February/2017');
      await expect(balance).toContainText('80,00');
      await expect(income).toContainText('5,00');
      await expect(income).toContainText('UnclearedR$ 5,00');
      await expect(expense).toContainText('40,00');
      await expect(expense).toContainText('ClearedR$ 40,00');
      await expect(balance).not.toContainText('980,00');

      await picker.click();
      await page
        .getByRole('button', { name: 'January 2017', exact: true })
        .click();
      await expect(balance).toContainText('120,00');
      await expect(income).toContainText('20,00');
      await expect(expense).toContainText('3,00');
    },
  );

  // The "Organize views" button is hidden on narrow screens.
  test.skip('organizes dashboard views from a narrow viewport', async () => {
    await page.setViewportSize({ width: 350, height: 700 });
    await page.goto('/home');

    const dashboard = page.getByTestId('reports-overview');
    await page.getByRole('button', { name: 'Organize views' }).click();

    const moveDownButtons = page.getByRole('button', {
      name: 'Move view down',
    });
    await expect(moveDownButtons).toHaveCount(3);
    await moveDownButtons.first().click();

    await expect(
      dashboard.getByRole('heading', { level: 2 }).first(),
    ).toHaveText('Expenses by category');
    await expect(page).toMatchThemeScreenshots();
  });

  test('keeps one visible dashboard without deleting older dashboards', async () => {
    const extraId = await page.evaluate(() =>
      window.$send('dashboard-create', { name: 'Previous dashboard' }),
    );

    for (const width of [350, 1200]) {
      await page.setViewportSize({ width, height: 700 });
      await page.goto(`/reports/${extraId}`);
      await expect(page).not.toHaveURL(new RegExp(`/reports/${extraId}$`));
      await expect(page.getByTestId('home-summary')).toBeVisible();
      await expect(
        page.getByRole('button', { name: 'Previous dashboard' }),
      ).toHaveCount(0);
    }

    const dashboards = await page.evaluate(() =>
      window.$send('dashboard-get-pages'),
    );
    expect(dashboards.some(dashboard => dashboard.id === extraId)).toBe(true);
  });

  // The narrow-width branch of the calendar report renders the mobile
  // `TransactionList`, whose rows call `useDisplayPayee`. That hook throws when
  // it renders outside a `DisplayPayeeProvider`, which took the whole report
  // down to `FeatureErrorFallback`. The wide-width branch never hit it because
  // it renders `TransactionTable`, which mounts its own provider internally.
  //
  // Add the calendar view first, then verify its narrow-width transaction list.
  test('transaction calendar renders its transaction list on a narrow viewport', async () => {
    const reportsPage = await navigation.goToReportsPage();
    await reportsPage.waitToLoad();
    // Reports cannot be added from a narrow screen, so it is added directly.
    await page.evaluate(async () => {
      const [dashboard] = await window.$send('dashboard-get-pages');
      await window.$send('dashboard-add-widget', {
        type: 'calendar-card',
        width: 4,
        height: 2,
        meta: null,
        dashboard_page_id: dashboard.id,
      });
    });
    await reportsPage.goToCalendarPage();

    await page.setViewportSize({ width: 350, height: 600 });

    const showTransactions = page.getByRole('button', {
      name: 'Show transactions',
    });
    const errorFallback = page.getByText(
      'Something went wrong loading this section.',
    );

    // Settle on whichever renders first so a crash reports as a visible error
    // boundary rather than as a timeout waiting for the button.
    await expect(showTransactions.or(errorFallback).first()).toBeVisible();
    await expect(errorFallback).not.toBeVisible();

    await showTransactions.click();

    const transactionList = page.getByLabel('Transaction list');
    await expect(transactionList).toBeVisible();

    // Rendering a row at all is the assertion that matters — a row is what
    // invokes `useDisplayPayee`.
    await expect(transactionList.getByRole('option').first()).toBeVisible();
    await expect(errorFallback).not.toBeVisible();
  });
});
