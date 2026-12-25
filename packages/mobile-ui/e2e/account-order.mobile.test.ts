import { expect, test } from './fixtures';
import { ConfigurationPage } from './page-models/configuration-page';

test.describe('Mobile Account Order', () => {
  test('adds new accounts last and reorders by holding and dragging', async ({
    browser,
  }) => {
    const page = await browser.newPage({
      viewport: { width: 360, height: 740 },
    });
    await page.goto('/');
    await new ConfigurationPage(page).createTestFile();
    await page.evaluate(async () => {
      await window.$send('account-create', { name: 'Newest' });
      // Outside the budget, which used to be ordered apart.
      await window.$send('account-create', {
        name: 'Voucher',
        offBudget: true,
      });
    });
    await page.goto('/accounts');

    const names = page.getByTestId('account-name');
    await expect(names.last()).toHaveText('Voucher');
    await expect(names.nth(-2)).toHaveText('Newest');

    const row = page
      .getByTestId('account-list-item')
      .filter({ hasText: 'Voucher' });
    const box = (await row.boundingBox())!;
    const x = box.x + box.width / 2;
    const y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.waitForTimeout(500);
    await page.mouse.move(x, y - box.height * 2, { steps: 10 });
    await page.mouse.up();

    await expect(names.nth(-3)).toHaveText('Voucher');
    // Letting go doesn't open the account.
    await expect(page).toHaveURL(/\/accounts$/);
    await page.reload();
    await expect(names.nth(-3)).toHaveText('Voucher');
    await expect(names.last()).toHaveText('Newest');
  });
});
