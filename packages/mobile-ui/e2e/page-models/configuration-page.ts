import type { Locator, Page } from '@playwright/test';

import { BootstrapPage } from './bootstrap-page';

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
  }
}
