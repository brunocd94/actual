import { expect, test } from './fixtures';

// Skipped: the app no longer offers the demonstration on screen.
test.skip('opens, edits and restores a separate demonstration budget', async ({
  browser,
}) => {
  test.setTimeout(120000);
  const page = await browser.newPage({ viewport: { width: 350, height: 600 } });
  async function goToGeneralSettings() {
    await page.getByRole('link', { name: 'Home', exact: true }).click();
    await page.getByRole('button', { name: 'Settings', exact: true }).click();
    await page.getByRole('link', { name: 'General', exact: true }).click();
  }
  await page.goto('/');
  await page.getByRole('button', { name: 'Set up my finances' }).click();
  await expect(page.getByTestId('home-summary')).toBeVisible();

  await goToGeneralSettings();
  await page
    .getByRole('button', { name: 'Open demonstration' })
    .evaluate((button: HTMLButtonElement) => button.click());
  await expect(page.getByTestId('home-summary')).toBeVisible({
    timeout: 15000,
  });

  await page.getByRole('button', { name: 'Select month' }).click();
  const monthPicker = page.locator('[data-month-picker]');
  for (let year = 2017; year < 2026; year++) {
    await monthPicker.getByRole('button', { name: 'Next' }).click();
  }
  await monthPicker.getByRole('button', { name: 'March 2026' }).click();
  const income = page.getByTestId('home-income');
  await expect(income).toContainText('R$ 7.700,00');
  await expect(income).toContainText('R$ 6.500,00');
  await expect(income).toContainText('R$ 1.200,00');
  const expenses = page.getByTestId('home-expense');
  await expect(expenses).toContainText('R$ 3.085,80');
  await expect(expenses).toContainText('R$ 2.840,00');
  await expect(expenses).toContainText('R$ 245,80');

  await page.getByRole('link', { name: 'Accounts', exact: true }).click();
  await expect(page.getByText('Conta corrente', { exact: true })).toBeVisible();
  await expect(page.getByText('Poupança', { exact: true })).toBeVisible();
  await expect(page.getByText('Carteira', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Add account' }).click();
  await page.getByLabel('Descrição').fill('Conta editada');
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByText('Conta editada', { exact: true })).toBeVisible();

  await page.getByRole('link', { name: 'Credit Card' }).click();
  await expect(
    page.getByText('Cartão principal', { exact: true }),
  ).toBeVisible();

  const tags = await page.evaluate(() => window.$send('tags-get'));
  expect(tags.map(tag => tag.tag).sort()).toEqual([
    'alimentacao',
    'casa',
    'lazer',
  ]);
  await page.getByRole('link', { name: 'Home', exact: true }).click();
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  await page.getByRole('link', { name: 'Rules', exact: true }).click();
  await expect(page.getByRole('main')).toContainText('Supermercado Avenida');
  await expect(page.getByRole('main')).toContainText('Mercado');

  await goToGeneralSettings();
  const restore = page.getByRole('button', { name: 'Restore demonstration' });
  await expect(restore).toBeVisible();

  await page
    .getByRole('button', { name: 'Return to budgets' })
    .evaluate((button: HTMLButtonElement) => button.click());
  await expect(page.getByText('Demonstração', { exact: true })).toBeVisible();
  await page.getByText('My Finances', { exact: true }).click();
  await page.getByRole('link', { name: 'Accounts', exact: true }).click();
  await expect(page.getByText('Conta editada', { exact: true })).toHaveCount(0);
  await expect(page.getByText('Conta corrente', { exact: true })).toHaveCount(
    0,
  );

  await goToGeneralSettings();
  await page
    .getByRole('button', { name: 'Open demonstration' })
    .evaluate((button: HTMLButtonElement) => button.click());
  await expect(page.getByTestId('home-summary')).toBeVisible({
    timeout: 15000,
  });
  await page.getByRole('link', { name: 'Accounts', exact: true }).click();
  await expect(page.getByText('Conta editada', { exact: true })).toBeVisible();

  await goToGeneralSettings();
  page.once('dialog', dialog => dialog.dismiss());
  await restore.evaluate((button: HTMLButtonElement) => button.click());
  await page.getByRole('link', { name: 'Accounts', exact: true }).click();
  await expect(page.getByText('Conta editada', { exact: true })).toBeVisible();

  await goToGeneralSettings();
  page.once('dialog', dialog => dialog.accept());
  await restore.evaluate((button: HTMLButtonElement) => button.click());
  await expect(page.getByTestId('home-summary')).toBeVisible({
    timeout: 30000,
  });
  await page.getByRole('link', { name: 'Accounts', exact: true }).click();
  await expect(page.getByText('Conta corrente', { exact: true })).toBeVisible();
  await expect(page.getByText('Conta editada', { exact: true })).toHaveCount(0);
  await page.close();
});

test('does not replace another or synchronized budget at the demo location', async ({
  browser,
}) => {
  const page = await browser.newPage();
  await page.goto('/');
  await expect(
    page.getByRole('button', { name: 'Set up my finances' }),
  ).toBeVisible();

  const result = await page.evaluate(async () => {
    const id = '_sample-budget';
    await window.$send('create-budget', { demoMode: true });
    await window.$send('save-prefs', { isDemo: false });
    await window.$send('close-budget');
    let collisionError = '';
    try {
      await window.$send('create-budget', { demoMode: true, resetDemo: true });
    } catch (error) {
      collisionError = (error as Error).message;
    }

    await window.$send('load-budget', { id });
    await window.$send('save-prefs', {
      isDemo: true,
      cloudFileId: 'synchronized-budget',
    });
    await window.$send('close-budget');
    let synchronizedError = '';
    try {
      await window.$send('create-budget', { demoMode: true, resetDemo: true });
    } catch (error) {
      synchronizedError = (error as Error).message;
    }
    return {
      collisionError,
      synchronizedError,
      budgets: await window.$send('get-budgets'),
    };
  });

  expect(result.collisionError).toContain('already used by another budget');
  expect(result.synchronizedError).toContain('already used by another budget');
  expect(result.budgets).toContainEqual(
    expect.objectContaining({
      id: '_sample-budget',
      name: 'Demonstração',
      cloudFileId: 'synchronized-budget',
    }),
  );
  await page.close();
});
