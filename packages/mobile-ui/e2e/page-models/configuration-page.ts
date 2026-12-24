import type { Locator, Page } from '@playwright/test';

import { BootstrapPage } from './bootstrap-page';
import { BudgetPage } from './budget-page';

export class ConfigurationPage {
  readonly page: Page;
  readonly heading: Locator;

  constructor(page: Page) {
    this.page = page;

    this.heading = page.getByRole('heading');
  }

  // A budget filled with sample accounts, categories and transactions.
  async createTestFile() {
    // The welcome button shows that the app is ready to receive commands.
    await this.page
      .getByRole('button', { name: 'Set up my finances', exact: true })
      .waitFor();
    await this.page.evaluate(() =>
      window.$send('create-budget', { testMode: true }),
    );
    await this.page.reload();

    await this.page.getByRole('link', { name: /^(Home|Principal)$/ }).waitFor();
    await this.page.goto('/budget');

    const budgetPage = new BudgetPage(this.page);
    await budgetPage.waitFor();
    return budgetPage;
  }

  async createDemoFile() {
    return this.createTestFile();
  }

  async clickOnStartSyncServer() {
    await this.page.getByRole('button', { name: 'Start' }).click();
    await this.page.waitForURL('**/bootstrap');
    return new BootstrapPage(this.page);
  }

  async startFresh() {
    await this.page.getByRole('button', { name: 'Set up my finances' }).click();
    await this.page.getByRole('link', { name: /^(Home|Principal)$/ }).waitFor();
    await this.page.goto('/budget');

    const budgetPage = new BudgetPage(this.page);
    await budgetPage.waitFor();
    return budgetPage;
  }

  async importBudget(type: 'YNAB4' | 'nYNAB' | 'Actual', file: string) {
    const fileChooserPromise = this.page.waitForEvent('filechooser');
    await this.page.getByRole('button', { name: 'Import my budget' }).click();

    switch (type) {
      case 'YNAB4':
        await this.page
          .getByRole('button', {
            name: 'YNAB4 The old unsupported desktop app',
          })
          .click();
        await this.page
          .getByRole('button', { name: 'Select zip file...' })
          .click();
        break;

      case 'nYNAB':
        await this.page
          .getByRole('button', { name: 'nYNAB The newer web app' })
          .click();
        await this.page.getByRole('button', { name: 'Select file...' }).click();
        break;

      case 'Actual':
        await this.page
          .getByRole('button', {
            name: 'My Finances Import a file exported from My Finances',
          })
          .click();
        await this.page.getByRole('button', { name: 'Select file...' }).click();
        break;

      default:
        throw new Error(`Unrecognized import type: ${String(type)}`);
    }

    const fileChooser = await fileChooserPromise;
    await fileChooser.setFiles(file);

    return new BudgetPage(this.page);
  }
}
