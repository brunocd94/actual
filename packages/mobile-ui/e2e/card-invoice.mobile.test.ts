import { expect, test } from './fixtures';
import { ConfigurationPage } from './page-models/configuration-page';
import { pickOption } from './page-models/pick-option';

test.describe('Mobile card invoice choice', () => {
  test('puts a purchase in a later invoice and projects it on the paying account', async ({
    browser,
  }) => {
    const page = await browser.newPage({
      viewport: { width: 360, height: 740 },
    });
    await page.goto('/');
    await new ConfigurationPage(page).createTestFile();
    const { cardId, accountId } = await page.evaluate(async () => {
      const groupId = await window.$send('category-group-create', {
        name: 'Electronics group',
      });
      await window.$send('category-create', { name: 'Electronics', groupId });
      const accountId = await window.$send('account-create', {
        name: 'Paying account',
      });
      const cardId = await window.$send('credit-card-create', {
        name: 'Chosen card',
        accountId,
        limitAmount: 100000,
        closingDay: 31,
        dueDay: 5,
      });
      return { cardId, accountId };
    });

    await page.goto(`/transactions/new?type=card&card=${cardId}&amount=12.34`);
    const invoice = page.getByRole('button', { name: 'Statement' });
    const open = (await invoice.getAttribute('data-value')) ?? '';
    await expect(page.getByTestId('invoice-reference')).toContainText(
      'Current statement',
    );
    const [year, month] = open.split('-').map(Number);
    const next = new Date(Date.UTC(year, month, 1)).toISOString().slice(0, 7);
    // Leaves the amount, which holds the other fields while being typed.
    await page.getByRole('heading', { name: 'New card expense' }).click();
    await pickOption(invoice, { value: next });
    await expect(page.getByTestId('invoice-reference')).toContainText(
      'Upcoming invoice',
    );
    await page.getByRole('textbox', { name: 'Description' }).fill('Phone');
    await page.getByRole('heading', { name: 'New card expense' }).click();
    await page.getByTestId('category-field').click();
    // Only expense categories are offered to an expense.
    await expect(
      page.getByRole('button', { name: 'Income', exact: true }),
    ).toHaveCount(0);
    await page.getByRole('button', { name: 'Electronics' }).click();
    await page.getByRole('button', { name: 'Add card expense' }).click();

    await expect
      .poll(() =>
        page.evaluate(async () => {
          const invoices = await window.$send('credit-card-invoices-get', {});
          return invoices
            .filter(item => item.total_amount > 0)
            .map(item => item.closing_date.slice(0, 7));
        }),
      )
      .toEqual([next]);

    // The whole purchase takes up the limit, though its invoice is a later one.
    await expect
      .poll(() =>
        page.evaluate(
          async id => (await window.$send('credit-card-used-limits-get'))[id],
          cardId,
        ),
      )
      .toBe(1234);

    await page.goto(`/accounts/${accountId}`);
    // Listed among the transactions of the paying account.
    const projected = page
      .getByLabel('Transaction list')
      .getByText(/Chosen card/);
    await expect(projected).toBeVisible();
    await projected.click();
    await expect(page.getByText('Phone')).toBeVisible();

    await page.goto('/transactions/new?type=income');
    await page.getByRole('heading', { name: 'New income' }).click();
    await page.getByTestId('category-field').click();
    await expect(page.getByRole('button', { name: 'Electronics' })).toHaveCount(
      0,
    );
    await page.close();
  });
});
