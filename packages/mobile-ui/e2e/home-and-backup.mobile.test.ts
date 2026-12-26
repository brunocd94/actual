import type { Page } from '@playwright/test';

import { expect, test } from './fixtures';
import { ConfigurationPage } from './page-models/configuration-page';
import { pickOption } from './page-models/pick-option';

async function openTestBudget(page: Page) {
  await page.goto('/');
  await new ConfigurationPage(page).createTestFile();
}

// A budget with one fixed expense due today, waiting to be confirmed.
async function createFixedEntry(page: Page) {
  await openTestBudget(page);
  const accountId = await page.evaluate(async () => {
    const groupId = await window.$send('category-group-create', {
      name: 'Services group',
    });
    await window.$send('category-create', { name: 'Services', groupId });
    return window.$send('account-create', { name: 'Fixed checking' });
  });
  await page.goto('/fixed');
  await page.getByRole('button', { name: 'New fixed entry' }).click();
  await page.getByRole('textbox', { name: 'Description' }).fill('E2E stream');
  await page.getByRole('textbox', { name: 'Amount' }).fill('39,90');
  await pickOption(page.getByRole('button', { name: 'Account or card' }), {
    value: accountId,
  });
  await pickOption(page.getByRole('button', { name: 'Category' }), {
    index: 0,
  });
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(
    page.getByTestId('fixed-entry').filter({ hasText: 'E2E stream' }),
  ).toBeVisible();
  return accountId;
}

test.describe('Mobile home shortcuts', () => {
  let page: Page;
  let cardAccountId: string;

  test.beforeEach(async ({ browser }) => {
    page = await browser.newPage({
      viewport: { width: 360, height: 740 },
      hasTouch: true,
    });
    await openTestBudget(page);
    cardAccountId = await page.evaluate(async () => {
      const accountId = await window.$send('account-create', {
        name: 'Paying account',
      });
      const cardId = await window.$send('credit-card-create', {
        name: 'Home card',
        accountId,
        limitAmount: 100000,
        closingDay: 20,
        dueDay: 28,
      });
      const cards = await window.$send('credit-cards-get');
      return cards.find(card => card.id === cardId)?.card_account_id ?? '';
    });
    await page.goto('/home');
  });

  test.afterEach(async () => {
    await page?.close();
  });

  for (const direction of ['income', 'expense']) {
    test(`opens the ${direction} transactions from the home`, async () => {
      await page
        .getByTestId(`home-${direction}`)
        .getByRole('button')
        .first()
        .click();

      await expect(page).toHaveURL(
        new RegExp(`/accounts/all\\?type=${direction}$`),
      );
    });
  }

  test('opens the card invoice with its dates', async () => {
    await page.getByTestId('home-invoices').getByRole('button').nth(1).click();

    await expect(page).toHaveURL(
      new RegExp(
        `/accounts/${cardAccountId}\\?invoiceStart=\\d{4}-\\d{2}-\\d{2}&invoiceEnd=`,
      ),
    );
  });

  test('reads the numbers again when the screen is pulled down', async () => {
    // The gesture has to start on the content, below the header.
    const box = await page.getByTestId('home-summary').boundingBox();
    expect(box).not.toBeNull();
    const x = (box?.x ?? 0) + 4;
    const y = (box?.y ?? 0) + 4;

    // The phone sends touches, which the pull gesture listens to.
    const touch = await page.context().newCDPSession(page);
    const send = (type: string, offset?: number) =>
      touch.send('Input.dispatchTouchEvent', {
        type: type as 'touchStart' | 'touchMove' | 'touchEnd',
        touchPoints: offset === undefined ? [] : [{ x, y: y + offset }],
      });
    await send('touchStart', 0);
    for (let offset = 20; offset <= 320; offset += 20) {
      await send('touchMove', offset);
    }
    await send('touchEnd');

    await expect(page.getByText('Values updated')).toBeVisible();
    await expect(page.getByTestId('home-summary')).toBeVisible();
  });
});

test.describe('Mobile entry waiting to be cleared', () => {
  test('opens from the transactions to be confirmed, only once', async ({
    browser,
  }) => {
    const page = await browser.newPage({
      viewport: { width: 360, height: 740 },
    });
    const accountId = await createFixedEntry(page);
    await page.goto('/accounts/all');
    await page
      .getByTestId('monthly-pending')
      .getByText('E2E stream')
      .first()
      .click();
    await expect(page).toHaveURL(/\/transactions\/new\?.*schedule=/);
    await page.getByRole('button', { name: /^Add / }).click();

    const entries = () =>
      page.evaluate(async id => {
        const { data } = (await window.$query(
          window
            .$q('transactions')
            .filter({ account: id })
            .select(['amount', 'cleared']),
        )) as { data: Array<{ amount: number; cleared: boolean }> };
        return data.map(({ amount, cleared }) => ({ amount, cleared }));
      }, accountId);
    await expect.poll(entries).toEqual([{ amount: -3990, cleared: true }]);
    // Confirmed once, it stops waiting.
    await page.goto('/accounts/all');
    await expect(
      page.getByTestId('monthly-pending').getByText('E2E stream'),
    ).toHaveCount(0);
    await page.close();
  });
});

test.describe('Mobile cleared status', () => {
  let page: Page;
  let accountId: string;

  test.beforeEach(async ({ browser }) => {
    page = await browser.newPage({ viewport: { width: 360, height: 740 } });
    accountId = await createFixedEntry(page);
  });

  test.afterEach(async () => {
    await page?.close();
  });

  const setCleared = (cleared: boolean) =>
    page.evaluate(
      async ({ account, value }) => {
        const { data } = (await window.$query(
          window.$q('transactions').filter({ account }).select(['id']),
        )) as { data: Array<{ id: string }> };
        await window.$send('transactions-batch-update', {
          updated: data.map(({ id }) => ({ id, cleared: value })),
        });
      },
      { account: accountId, value: cleared },
    );

  const calendarEntry = () =>
    page
      .getByTestId('planning-timeline')
      .getByTestId('calendar-day')
      .filter({ hasText: 'E2E stream (fixed)' });

  test('is the same in the fixed entries and in the calendar', async () => {
    // Posted, but not confirmed.
    await page.evaluate(async () => {
      const { data } = (await window.$query(
        window.$q('schedules').filter({ name: 'E2E stream' }).select(['id']),
      )) as { data: Array<{ id: string }> };
      await window.$send('schedule/post-transaction', { id: data[0].id });
    });
    const entry = page
      .getByTestId('fixed-entry')
      .filter({ hasText: 'E2E stream' });
    await expect(entry).toContainText('Not cleared');
    await expect(entry.getByRole('button', { name: 'Post' })).toBeEnabled();

    await page.goto('/budget?view=timeline');
    await expect(calendarEntry()).toHaveCount(1);
    await expect(calendarEntry()).toContainText('Not cleared');

    await setCleared(true);
    await page.goto('/budget?view=timeline');
    await expect(
      calendarEntry().getByText('Posted', { exact: true }),
    ).toBeVisible();

    await setCleared(false);
    await page.goto('/budget?view=timeline');
    await expect(calendarEntry()).toContainText('Not cleared');
    await expect(
      calendarEntry().getByText('Posted', { exact: true }),
    ).toHaveCount(0);
  });
});

test.describe('Mobile fixed entry totals', () => {
  test('counts a fixed entry not posted yet on the home and transactions', async ({
    browser,
  }) => {
    // Reads the home and the transactions twice.
    test.slow();
    const page = await browser.newPage({
      viewport: { width: 360, height: 740 },
    });
    await createFixedEntry(page);
    // The last amount written in a piece of the screen, in cents.
    const cents = (text: string) => {
      const amount = text.match(/-?R\$\s*[\d.]+,\d{2}/g)?.at(-1) ?? '';
      return Number(amount.replace(/[^\d-]/g, ''));
    };
    async function readTotals() {
      await page.goto('/home');
      const forecast = page.getByTestId('home-free-to-spend');
      await expect(forecast).toContainText('R$');
      const rows = (await forecast.innerText()).match(/-?R\$\s*[\d.]+,\d{2}/g);
      const [expected, balance, income, expenses] = (rows ?? []).map(cents);
      // The forecast adds up, from the same numbers as the header.
      expect(expected).toBe(balance + income + expenses);
      await page.goto('/accounts/all');
      const summary = page.getByTestId('monthly-transaction-summary');
      await expect(summary).toContainText('R$');
      // The fixed entries are listed after the transactions.
      await page.waitForTimeout(1000);
      return {
        home: -expenses,
        transactions: cents(await summary.innerText()),
      };
    }

    const withEntry = await readTotals();
    await page.goto('/fixed');
    await page
      .getByTestId('fixed-entry')
      .filter({ hasText: 'E2E stream' })
      .click();
    await page.getByRole('button', { name: 'Delete' }).click();
    await page
      .getByRole('dialog')
      .getByRole('button', { name: 'Delete' })
      .click();
    const without = await readTotals();

    expect(withEntry.home - without.home).toBe(3990);
    expect(withEntry.transactions - without.transactions).toBe(3990);
    await page.close();
  });
});

test.describe('Mobile projected balance', () => {
  test('carries fixed entries into the months ahead', async ({ browser }) => {
    const page = await browser.newPage({
      viewport: { width: 360, height: 740 },
    });
    await createFixedEntry(page);
    await page.goto('/accounts');
    const account = page
      .getByTestId('account-list-item')
      .filter({ hasText: 'Fixed checking' })
      .getByTestId('account-projected-balance');
    // Due today, not confirmed yet.
    await expect(account).toContainText('39,90');
    // A month later it is owed twice.
    await page.getByRole('button', { name: 'Next month' }).click();
    await expect(account).toContainText('79,80');
    await expect(page.getByTestId('accounts-projected')).toBeVisible();
    await page.close();
  });
});

test.describe('Mobile due dates', () => {
  test('highlights what is late and carries it into the next month', async ({
    browser,
  }) => {
    const page = await browser.newPage({
      viewport: { width: 360, height: 740 },
    });
    await openTestBudget(page);
    await page.evaluate(async () => {
      const account = await window.$send('account-create', {
        name: 'Late checking',
      });
      const payee = await window.$send('payee-create', { name: 'Old bill' });
      await window.$send('transactions-batch-update', {
        added: [
          {
            id: crypto.randomUUID(),
            account,
            payee,
            date: '2016-12-20',
            amount: -4321,
            cleared: false,
          },
        ],
      });
    });
    await page.goto('/home');
    await expect(page.getByTestId('home-due-late')).toContainText('Old bill');
    // The bill is from before the month shown, so it is carried over.
    const carried = page.getByTestId('home-forecast-carried');
    await expect(carried).toContainText('Earlier months and transfers');
    await page.getByRole('button', { name: 'Next month' }).click();
    await expect(carried).toContainText('Open from earlier months');
    await page.close();
  });
});

test.describe('Mobile forecast shortcut', () => {
  test('opens the forecast tab of the planning screen', async ({ browser }) => {
    const page = await browser.newPage({
      viewport: { width: 360, height: 740 },
    });
    await openTestBudget(page);
    await page.goto('/home');
    await page.getByRole('button', { name: 'View forecast' }).click();
    await expect(page).toHaveURL(/\/budget\?view=forecast$/);
    await page.close();
  });
});

test.describe('Mobile search', () => {
  test('finds a transaction of another month', async ({ browser }) => {
    const page = await browser.newPage({
      viewport: { width: 360, height: 740 },
    });
    await openTestBudget(page);
    await page.evaluate(async () => {
      const account = await window.$send('account-create', {
        name: 'Old checking',
      });
      const payee = await window.$send('payee-create', {
        name: 'Long ago shop',
      });
      await window.$send('transactions-batch-update', {
        added: [
          {
            id: crypto.randomUUID(),
            account,
            payee,
            date: '2015-03-10',
            amount: -1234,
            cleared: true,
          },
        ],
      });
    });
    await page.goto('/accounts/all');
    await expect(page.getByText('Long ago shop')).toHaveCount(0);
    await page.getByPlaceholder(/^Search/).fill('Long ago');
    await expect(page.getByText('Long ago shop')).toBeVisible();
    await page.close();
  });
});

test.describe('Mobile cloud backup account', () => {
  let page: Page;

  test.beforeEach(async ({ browser }) => {
    page = await browser.newPage({ viewport: { width: 360, height: 740 } });
    await openTestBudget(page);
    await page.evaluate(() => {
      localStorage.setItem(
        'myfinances-google-account',
        JSON.stringify({
          provider: 'microsoft',
          id: 'test-user',
          email: 'test@example.test',
          name: 'Test',
        }),
      );
    });
    await page.goto('/settings/google-drive');
    await expect(page.getByText('test@example.test')).toBeVisible();
  });

  test.afterEach(async () => {
    await page?.close();
  });

  test('signs out and keeps the data', async () => {
    await page.getByRole('button', { name: 'Sign out', exact: true }).click();
    await page
      .getByRole('button', { name: 'Sign out and keep the data' })
      .click();

    await expect(page.getByText('test@example.test')).toHaveCount(0);
    await expect(
      page.getByRole('button', { name: 'Sign in with Google' }),
    ).toBeVisible();
    const budgets = await page.evaluate(() => window.$send('get-budgets'));
    expect(budgets.length).toBeGreaterThan(0);
  });

  test('keeps the data when the backup before removing it fails', async () => {
    // The browser has no sign-in plugin, so the backup cannot be sent.
    await page.getByRole('button', { name: 'Sign out', exact: true }).click();
    await page
      .getByRole('button', {
        name: 'Sign out and remove the data from this device',
      })
      .click();

    await expect(page.getByRole('alert').first()).toContainText(
      'Could not sign out.',
    );
    await expect(page.getByText('test@example.test')).toBeVisible();
    const budgets = await page.evaluate(() => window.$send('get-budgets'));
    expect(budgets.length).toBeGreaterThan(0);
  });
});
