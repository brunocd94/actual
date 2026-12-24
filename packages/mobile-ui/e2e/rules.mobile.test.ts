import type { Page } from '@playwright/test';

import { expect, test } from './fixtures';
import { ConfigurationPage } from './page-models/configuration-page';
import { MobileNavigation } from './page-models/mobile-navigation';
import type { MobileRulesPage } from './page-models/mobile-rules-page';

// The rules screen is hidden from the menus for now.
test.describe.skip('Mobile Rules', () => {
  let page: Page;
  let navigation: MobileNavigation;
  let rulesPage: MobileRulesPage;
  let configurationPage: ConfigurationPage;

  test.beforeEach(async ({ browser }) => {
    page = await browser.newPage();
    navigation = new MobileNavigation(page);
    configurationPage = new ConfigurationPage(page);

    // Set mobile viewport
    await page.setViewportSize({
      width: 350,
      height: 600,
    });

    await page.goto('/');
    await configurationPage.createTestFile();

    // Navigate to rules page and wait for it to load
    rulesPage = await navigation.goToRulesPage();
  });

  test.afterEach(async () => {
    await page?.close();
  });

  test('clicking add button opens rule creation form', async () => {
    await rulesPage.clickAddRule();

    await expect(
      page.getByRole('heading', { name: 'Create Rule' }),
    ).toBeVisible();
  });

  test('clicking on a rule opens edit form', async () => {
    await expect(async () => {
      const ruleCount = await rulesPage.getRuleCount();
      expect(ruleCount).toBeGreaterThan(0);
    }).toPass();

    await rulesPage.clickRule(0);

    await expect(
      page.getByRole('heading', { name: 'Edit Rule' }),
    ).toBeVisible();
  });
});
