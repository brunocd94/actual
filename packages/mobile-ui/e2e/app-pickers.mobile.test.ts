import { expect, test } from './fixtures';
import { ConfigurationPage } from './page-models/configuration-page';
import { pickOption } from './page-models/pick-option';

test.describe('Mobile app pickers', () => {
  test('offers registered tags, a day/month/year calendar and marks accounts out of the total', async ({
    browser,
  }) => {
    const page = await browser.newPage({
      viewport: { width: 360, height: 740 },
    });
    await page.goto('/');
    await new ConfigurationPage(page).createTestFile();
    await page.evaluate(async () => {
      await window.$send('tags-create', { tag: 'viagem' });
      const accountId = await window.$send('account-create', {
        name: 'Hidden savings',
      });
      await window.$send('account-update', {
        id: accountId,
        name: 'Hidden savings',
        include_in_total: 0,
      });
      await window.$send('credit-card-create', {
        name: 'Gold',
        institution: 'Nubank',
        brand: 'Visa',
        accountId,
        limitAmount: 100000,
        closingDay: 31,
        dueDay: 5,
      });
    });

    await page.goto('/transactions/new?type=expense');
    await page.getByRole('heading', { name: 'New expense' }).click();

    // The card reads as institution - card - brand.
    await page.getByTestId('account-field').click();
    const sheet = page.getByRole('dialog');
    await expect(
      sheet.getByRole('button', { name: 'Nubank - Gold - Visa' }),
    ).toBeVisible();
    await sheet.locator('[data-value]').last().click();
    await expect(page.getByTestId('account-field')).toContainText(
      'Nubank - Gold - Visa',
    );

    await page.getByTestId('date-field').click();
    await page
      .getByRole('dialog')
      .getByRole('button', { name: '15/01/2017' })
      .click();
    await expect(page.getByTestId('date-field')).toHaveText('15/01/2017');

    // Only the registered tag can be picked; there is nothing to type it in.
    await page.getByTestId('tags-field').click();
    const tags = page.getByRole('dialog');
    await expect(tags.getByRole('textbox')).toHaveCount(0);
    await tags.getByRole('button', { name: '#viagem' }).click();
    await tags.getByRole('button', { name: 'Done' }).click();
    await expect(page.getByTestId('tags-field')).toHaveText('#viagem');

    await page.goto('/accounts');
    await expect(page.getByTestId('account-out-of-total')).toHaveCount(1);

    await page.goto('/fixed');
    await page.getByRole('button', { name: 'New fixed entry' }).click();
    await pickOption(page.getByRole('button', { name: 'Repeats' }), {
      value: 'yearly',
    });
    await expect(page.locator('select, input[type="date"]')).toHaveCount(0);
    await page.close();
  });
});
