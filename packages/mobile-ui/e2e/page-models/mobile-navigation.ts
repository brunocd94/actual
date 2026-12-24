import type { Locator, Page } from '@playwright/test';

import { MobileAccountPage } from './mobile-account-page';
import { MobileAccountsPage } from './mobile-accounts-page';
import { MobileBankSyncPage } from './mobile-bank-sync-page';
import { MobileBudgetPage } from './mobile-budget-page';
import { MobileReportsPage } from './mobile-reports-page';
import { MobileRulesPage } from './mobile-rules-page';
import { MobileSchedulesPage } from './mobile-schedules-page';
import { MobileTransactionEntryPage } from './mobile-transaction-entry-page';
import { SettingsPage } from './settings-page';

const ROUTES_BY_PAGE = {
  Budget: '/budget',
  Accounts: '/accounts',
  Transaction: '/transactions/new',
  Reports: '/reports',
  Schedules: '/schedules',
  Settings: '/settings',
};

export class MobileNavigation {
  readonly page: Page;
  readonly heading: Locator;

  constructor(page: Page) {
    this.page = page;
    this.heading = page.getByRole('heading');
  }

  async navigateToPage<T extends { waitFor: Locator['waitFor'] }>(
    pageName: keyof typeof ROUTES_BY_PAGE,
    pageModelFactory: () => T,
  ): Promise<T> {
    const pageInstance = pageModelFactory();

    if (this.page.url().endsWith(ROUTES_BY_PAGE[pageName])) {
      // Already on the page.
      return pageInstance;
    }

    // Pages with a tab in the bottom bar. The others are reached by address,
    // without reloading the app.
    const tabNames: Partial<Record<keyof typeof ROUTES_BY_PAGE, string>> = {
      Budget: 'Planning',
      Accounts: 'Accounts',
    };
    const tabName = tabNames[pageName];
    const tab = tabName
      ? this.page
          .getByRole('navigation', { name: 'Main navigation' })
          .getByRole('link', { name: tabName, exact: true })
      : null;

    if (tab && (await tab.count()) > 0) {
      await tab.click();
    } else {
      await this.page.evaluate(route => {
        window.history.pushState({}, '', route);
        window.dispatchEvent(new PopStateEvent('popstate'));
      }, ROUTES_BY_PAGE[pageName]);
    }

    await pageInstance.waitFor();
    return pageInstance;
  }

  async goToBudgetPage() {
    await this.page.goto('/budget');
    const budgetPage = new MobileBudgetPage(this.page);
    await budgetPage.waitFor({ state: 'visible' });
    return budgetPage;
  }

  async goToAccountsPage() {
    return await this.navigateToPage(
      'Accounts',
      () => new MobileAccountsPage(this.page),
    );
  }

  async goToUncategorizedPage() {
    const button = this.page.getByRole('button', { name: 'Categorize' });
    await button.click();

    return new MobileAccountPage(this.page);
  }

  async goToTransactionEntryPage() {
    return await this.navigateToPage(
      'Transaction',
      () => new MobileTransactionEntryPage(this.page),
    );
  }

  async goToReportsPage() {
    return await this.navigateToPage(
      'Reports',
      () => new MobileReportsPage(this.page),
    );
  }

  async goToSchedulesPage() {
    return this.navigateToPage(
      'Schedules',
      () => new MobileSchedulesPage(this.page),
    );
  }

  async goToRulesPage() {
    const settingsPage = await this.goToSettingsPage();
    await settingsPage.goToSection('Rules');

    const rulesPage = new MobileRulesPage(this.page);
    await rulesPage.waitFor();
    return rulesPage;
  }

  async goToBankSyncPage() {
    const settingsPage = await this.goToSettingsPage();
    await settingsPage.goToSection('Bank Sync');

    const bankSyncPage = new MobileBankSyncPage(this.page);
    await bankSyncPage.waitFor();
    return bankSyncPage;
  }

  async goToSettingsPage() {
    if (!this.page.url().includes('/settings')) {
      await this.page
        .getByRole('navigation', { name: 'Main navigation' })
        .getByRole('link', { name: 'Home' })
        .click();
      await this.page
        .getByRole('button', { name: 'Settings', exact: true })
        .click();
    }
    const settingsPage = new SettingsPage(this.page);
    await settingsPage.waitFor();
    return settingsPage;
  }
}
