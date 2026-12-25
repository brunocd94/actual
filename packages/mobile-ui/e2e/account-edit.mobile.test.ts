import { expect, test } from './fixtures';
import { ConfigurationPage } from './page-models/configuration-page';

test.describe('Mobile Account Edit', () => {
  test('saves the account with the chosen color', async ({ browser }) => {
    const page = await browser.newPage({
      viewport: { width: 360, height: 740 },
    });
    await page.goto('/');
    await new ConfigurationPage(page).createTestFile();
    await page.evaluate(() =>
      window.$send('account-create', { name: 'Color checking' }),
    );
    await page.goto('/accounts');

    const row = page
      .getByTestId('account-list-item')
      .filter({ hasText: 'Color checking' });
    await row.waitFor();
    const box = (await row.boundingBox())!;
    const y = box.y + box.height / 2;
    await page.mouse.move(box.x + 20, y);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width - 20, y, { steps: 12 });
    await page.mouse.up();

    const form = page.locator('[data-account-form]');
    await form.getByRole('button', { name: /Select institution/ }).click();
    const picker = page.getByRole('dialog', { name: 'Institution' });
    await picker.getByRole('searchbox').fill('itau');
    await picker.getByRole('button', { name: 'Itaú' }).click();
    await form.getByRole('button', { name: 'Choose color' }).click();
    await page
      .getByRole('textbox', { name: /hex|hexadecimal/i })
      .fill('#D32F2F');
    // The color menu has its own Save and Cancel.
    await page
      .getByRole('dialog', { name: /hex/i })
      .getByRole('button', { name: 'Save' })
      .click();
    // On the home screen implies counting in the total.
    const onHome = form.getByRole('checkbox', { name: 'Show on home screen' });
    const inTotal = form.getByRole('checkbox', { name: 'Include in total' });
    await expect(onHome).toBeChecked();
    await expect(inTotal).toBeDisabled();
    await onHome.click();
    await inTotal.click();
    await expect(inTotal).not.toBeChecked();
    await onHome.click();
    await expect(inTotal).toBeChecked();
    await expect(inTotal).toBeDisabled();

    // The name is left as it is, which used to block saving.
    await form.getByRole('button', { name: 'Save' }).click();
    await expect(form).toHaveCount(0);

    await expect(row.locator('img[data-institution="itau"]')).toBeVisible();

    // The dot beside the name takes the chosen color.
    await expect
      .poll(() =>
        row.evaluate(element =>
          [...element.querySelectorAll('div')].some(
            node =>
              getComputedStyle(node).backgroundColor === 'rgb(211, 47, 47)',
          ),
        ),
      )
      .toBe(true);

    await page.goto('/reports');
    const home = page.getByTestId('home-accounts');
    await expect(home.getByText('Color checking')).toBeVisible();
    await page.close();
  });
});
