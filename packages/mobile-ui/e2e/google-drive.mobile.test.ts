import { expect, test } from './fixtures';

test('offers Google Drive restore during Android onboarding', async ({
  browser,
}) => {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    userAgent:
      'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36',
  });
  await page.addInitScript(() => {
    Object.defineProperty(window, 'Capacitor', {
      configurable: true,
      writable: true,
      value: {
        getPlatform: () => 'android',
        isNativePlatform: () => true,
        isPluginAvailable: () => false,
        Plugins: {},
      },
    });
  });
  await page.goto('/');
  const restore = page.getByRole('button', {
    name: 'Restaurar do Google Drive',
  });
  await expect(restore).toBeVisible();
  await expect(restore.locator('..')).toMatchThemeScreenshots();
  page.once('dialog', dialog => dialog.dismiss());
  await restore.click();
  await expect(restore).toBeVisible();
  await page.close();
});

test('backs up and restores multiple budgets in browser storage', async ({
  browser,
}) => {
  const page = await browser.newPage();
  await page.goto('/');
  await expect(
    page.getByRole('button', { name: 'Set up my finances' }),
  ).toBeVisible();
  const result = await page.evaluate(async () => {
    await window.$send('create-budget', {
      budgetName: 'First',
      avoidUpload: true,
    });
    await window.$send('close-budget');
    await window.$send('create-budget', {
      budgetName: 'Second',
      avoidUpload: true,
    });
    const budgets = await window.$send('get-budgets');
    const archive = await window.$send('export-full-backup', {
      clientSettings: {},
    });
    await window.$send('close-budget');
    const restored = await window.$send('import-full-backup', {
      buffer: Uint8Array.from(archive).buffer,
    });
    const allBudgets = await window.$send('get-budgets');
    return { budgets, restored, allBudgets };
  });
  expect(result.budgets).toHaveLength(2);
  expect(Object.keys(result.restored.budgetIds)).toHaveLength(2);
  expect(result.allBudgets).toHaveLength(4);
  await page.reload();
  await expect(page.getByText('First', { exact: true })).toHaveCount(2);
  await expect(page.getByText('Second', { exact: true })).toHaveCount(2);
  await page.close();
});
