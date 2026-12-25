import { expect, test } from './fixtures';
import { ConfigurationPage } from './page-models/configuration-page';

test.describe('Mobile Clear Data', () => {
  test('clears local data only after the word is typed', async ({
    browser,
  }) => {
    const page = await browser.newPage({
      viewport: { width: 350, height: 600 },
    });
    await page.goto('/');
    await new ConfigurationPage(page).createTestFile();
    await page.goto('/settings/general');

    await page.getByRole('button', { name: 'Clear local data' }).click();
    const confirm = page.getByRole('button', { name: 'Delete permanently' });
    await expect(confirm).toBeDisabled();
    const word = page.getByRole('textbox', {
      name: 'To confirm, type deletar',
    });
    await word.fill('delet');
    await expect(confirm).toBeDisabled();
    await word.fill('Deletar');
    await confirm.click();

    await expect
      .poll(() =>
        page
          .evaluate(async () => (await window.$send('get-budgets')).length)
          // The page reloads in the middle of this.
          .catch(() => -1),
      )
      .toBe(0);
    await page.close();
  });
});
