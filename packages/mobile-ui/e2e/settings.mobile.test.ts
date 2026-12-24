import { readFile } from 'node:fs/promises';

import type { Page } from '@playwright/test';

import { expect, test } from './fixtures';
import { ConfigurationPage } from './page-models/configuration-page';
import { MobileNavigation } from './page-models/mobile-navigation';

test.describe('Mobile Settings', () => {
  let page: Page;
  let navigation: MobileNavigation;
  let configurationPage: ConfigurationPage;

  test.beforeEach(async ({ browser }) => {
    page = await browser.newPage();
    navigation = new MobileNavigation(page);
    configurationPage = new ConfigurationPage(page);

    await page.setViewportSize({
      width: 350,
      height: 600,
    });
    await page.goto('/');
    await configurationPage.createTestFile();
  });

  test.afterEach(async () => {
    await page?.close();
  });

  test('checks that settings page can be opened', async () => {
    const settingsPage = await navigation.goToSettingsPage();
    const mainNavigation = page.getByRole('navigation', {
      name: 'Main navigation',
    });
    await expect(
      mainNavigation.getByRole('link', { name: 'More' }),
    ).toHaveCount(0);
    await expect(
      settingsPage.settingsNav
        .getByRole('link', { name: 'Rules' })
        .locator('i.fi-rr-settings-sliders'),
    ).toBeVisible();
    const heading = page.getByRole('heading', { name: 'Settings' });
    const back = page.getByRole('button', { name: 'Back' });
    const headingBox = await heading.boundingBox();
    const backBox = await back.boundingBox();
    if (!headingBox || !backBox) {
      throw new Error('Expected the settings header and back button');
    }
    expect(backBox.x + backBox.width).toBeLessThan(headingBox.x);

    const downloadPromise = page.waitForEvent('download');

    await settingsPage.exportData();

    const download = await downloadPromise;

    expect(download.suggestedFilename()).toMatch(/^\d{4}-\d{2}-\d{2}-.*.zip$/);
    const archive = await readFile(await download.path());
    expect(archive.subarray(0, 4).toString('hex')).toBe('504b0304');
    expect(archive.includes(Buffer.from('db.sqlite'))).toBe(true);
    expect(archive.includes(Buffer.from('metadata.json'))).toBe(true);
    await expect(
      page.getByText('Display language', { exact: true }),
    ).toBeVisible();
    await expect(
      page.getByText(/is the display language of all text/),
    ).toHaveCount(0);
    await expect(page.getByText(/your data as a zip file/)).toHaveCount(0);
  });

  test('returns from settings and the profile to the appropriate page', async () => {
    await navigation.goToSettingsPage();
    await page.getByRole('link', { name: 'General', exact: true }).click();
    await page.getByRole('button', { name: 'Back' }).click();
    await expect(page).toHaveURL(/\/settings$/);
    await page.getByRole('link', { name: 'Rules', exact: true }).click();
    await expect(
      page.getByRole('button', { name: 'Add new rule' }),
    ).toBeVisible();
    const ruleHeading = page.getByRole('heading', { name: 'Rules' });
    const ruleBack = page.getByRole('button', { name: 'Back' });
    const ruleHeadingBox = await ruleHeading.boundingBox();
    const ruleBackBox = await ruleBack.boundingBox();
    if (!ruleHeadingBox || !ruleBackBox) {
      throw new Error('Expected the rules header and back button');
    }
    expect(ruleBackBox.x + ruleBackBox.width).toBeLessThan(ruleHeadingBox.x);
    await ruleBack.click();
    await expect(page).toHaveURL(/\/settings$/);
    await page.getByRole('button', { name: 'Back' }).click();
    await expect(page.getByTestId('home-summary')).toBeVisible();

    await page.getByRole('button', { name: 'Google account' }).click();
    await expect(page).toHaveURL(/\/settings\/google-drive$/);
    await page.getByRole('button', { name: 'Back' }).click();
    await expect(page.getByTestId('home-summary')).toBeVisible();
  });
});
