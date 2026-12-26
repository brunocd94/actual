import type { Page } from '@playwright/test';
import { zipSync } from 'fflate';

import { expect, test } from './fixtures';

const text = (value: unknown) =>
  new TextEncoder().encode(JSON.stringify(value));

const nynab = {
  data: {
    plan: {
      name: 'From nYNAB',
      accounts: [
        {
          id: 'account',
          name: 'Checking',
          on_budget: true,
          closed: false,
          deleted: false,
        },
      ],
      payees: [],
      payee_locations: [],
      category_groups: [],
      categories: [],
      months: [],
      transactions: [],
      subtransactions: [],
      scheduled_transactions: [],
      scheduled_subtransactions: [],
    },
  },
};

// The .ynab4 folder of a budget, compressed.
const ynab4 = zipSync({
  'Home.ynab4/Budget.ymeta': text({ relativeDataFolderName: 'data' }),
  'Home.ynab4/data/devices/A.ydevice': text({
    deviceGUID: 'device',
    shortDeviceId: 'A',
    knowledge: 'A-1',
    hasFullKnowledge: true,
  }),
  'Home.ynab4/data/device/Budget.yfull': text({
    accounts: [
      {
        entityId: 'account',
        accountName: 'Checking',
        onBudget: true,
        hidden: false,
        sortableIndex: 0,
      },
    ],
    payees: [],
    masterCategories: [],
    transactions: [],
    scheduledTransactions: [],
    monthlyBudgets: [],
  }),
});

test.describe('Mobile budget import', () => {
  let page: Page;

  test.beforeEach(async ({ browser }) => {
    page = await browser.newPage({ viewport: { width: 360, height: 740 } });
    await page.goto('/');
    // Waits for the app to be ready.
    await page.getByRole('button', { name: 'Set up my finances' }).waitFor();
  });

  test.afterEach(async () => {
    await page?.close();
  });

  async function pickFile(option: string, name: string, content: Uint8Array) {
    await page.getByRole('button', { name: 'Import my budget' }).click();
    await page.getByRole('button', { name: new RegExp(`^${option}`) }).click();
    const chooser = page.waitForEvent('filechooser');
    await page.getByRole('button', { name: /^Select / }).click();
    await (
      await chooser
    ).setFiles({
      name,
      mimeType: 'application/octet-stream',
      buffer: Buffer.from(content),
    });
  }

  const opened = () =>
    expect(page.getByRole('link', { name: /^Home$/ })).toBeVisible();

  const accountNames = () =>
    page.evaluate(async () =>
      (await window.$send('accounts-get')).map(account => account.name),
    );

  // A file written by the app, with one account to recognize it by.
  async function exportFile(command: 'export-budget' | 'export-full-backup') {
    await page.evaluate(async () => {
      await window.$send('create-budget', { budgetName: 'Source' });
      await window.$send('account-create', { name: 'Exported account' });
    });
    const bytes = await page.evaluate(async handler => {
      const result =
        handler === 'export-budget'
          ? (await window.$send('export-budget')).data
          : await window.$send('export-full-backup', { clientSettings: {} });
      await window.$send('close-budget');
      return Array.from(result as Uint8Array);
    }, command);
    await page.reload();
    return Uint8Array.from(bytes);
  }

  for (const command of ['export-budget', 'export-full-backup'] as const) {
    test(`opens the file of ${command}`, async () => {
      const file = await exportFile(command);
      await page.getByRole('button', { name: /Import/ }).click();
      await page.getByRole('button', { name: /^MyFinances/ }).click();
      const chooser = page.waitForEvent('filechooser');
      await page.getByRole('button', { name: /^Select / }).click();
      await (
        await chooser
      ).setFiles({
        name: 'data.zip',
        mimeType: 'application/zip',
        buffer: Buffer.from(file),
      });

      await opened();
      await expect.poll(accountNames).toContain('Exported account');
    });
  }

  test('opens a nYNAB export', async () => {
    await pickFile('nYNAB', 'plan.json', text(nynab));

    await opened();
    await expect.poll(accountNames).toContain('Checking');
  });

  test('opens a YNAB4 folder compressed', async () => {
    await pickFile('YNAB4', 'Home.ynab4.zip', ynab4);

    await opened();
    await expect.poll(accountNames).toContain('Checking');
  });

  for (const [option, name, message] of [
    ['MyFinances', 'notes.zip', 'not a .zip file'],
    ['nYNAB', 'notes.json', 'not a nYNAB export'],
    ['YNAB4', 'notes.zip', 'not a YNAB4 budget'],
  ]) {
    test(`says why a wrong file is refused by ${option}`, async () => {
      await pickFile(option, name, text('not a budget'));

      await expect(page.getByRole('alert')).toContainText(message);
    });
  }
});
