import { expect, test } from './fixtures';
import { ConfigurationPage } from './page-models/configuration-page';

test.describe('Mobile Categories and Adjustments', () => {
  test('scrolls, reorders categories and capitalizes new names', async ({
    browser,
  }) => {
    const page = await browser.newPage({
      viewport: { width: 360, height: 560 },
    });
    await page.goto('/');
    await new ConfigurationPage(page).createTestFile();
    await page.goto('/settings/categories');

    const rows = page.locator('[data-reorder-id]');
    await rows.last().scrollIntoViewIfNeeded();
    await expect(rows.last()).toBeInViewport();

    const food = page.getByText('Food', { exact: true });
    await food.scrollIntoViewIfNeeded();
    const before = await subcategories();
    const box = (await food.boundingBox())!;
    const x = box.x + box.width / 2;
    const y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.waitForTimeout(500);
    await page.mouse.move(x, y + 56, { steps: 8 });
    await page.mouse.up();
    const expected = [before[1], before[0], ...before.slice(2)];
    await expect.poll(subcategories).toEqual(expected);
    await page.reload();
    await expect.poll(subcategories).toEqual(expected);

    await page.getByRole('button', { name: 'Add new category' }).click();
    const name = page.getByRole('textbox', { name: 'Category name' });
    await name.pressSequentially('viagem');
    await expect(name).toHaveValue('Viagem');

    async function subcategories() {
      return page
        .getByRole('button', { name: /^Delete subcategory / })
        .evaluateAll(buttons =>
          buttons.slice(0, 3).map(button => button.ariaLabel),
        );
    }
  });

  test('adjusts the balance of an account', async ({ browser }) => {
    const page = await browser.newPage({
      viewport: { width: 360, height: 740 },
    });
    await page.goto('/');
    await new ConfigurationPage(page).createTestFile();
    const id = await page.evaluate(() =>
      window.$send('account-create', { name: 'Yield', balance: 100 }),
    );
    await page.goto(`/accounts/${id}`);

    await page.getByRole('button', { name: 'Adjust balance' }).click();
    const dialog = page.getByRole('dialog', { name: 'Adjust balance' });
    await expect(dialog).toContainText('100,00');
    await dialog
      .getByRole('textbox', { name: 'Correct account balance' })
      .pressSequentially('10045');
    await dialog.getByRole('button', { name: 'Save' }).click();
    await expect(page.getByText('Ajuste').first()).toBeVisible();
  });
});
