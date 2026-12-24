import * as monthUtils from '@actual-app/core/shared/months';
import { expect } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';

import { MobileAccountPage } from './mobile-account-page';
import { BalanceMenuModal } from './mobile-balance-menu-modal';
import { BudgetMenuModal } from './mobile-budget-menu-modal';
import { CategoryGroupMenuModal } from './mobile-category-group-menu-modal';
import { CategoryMenuModal } from './mobile-category-menu-modal';
import { EnvelopeBudgetSummaryModal } from './mobile-envelope-budget-summary-modal';
import { TrackingBudgetSummaryModal } from './mobile-tracking-budget-summary-modal';

export class MobileBudgetPage {
  readonly page: Page;
  readonly heading: Locator;
  readonly selectedBudgetMonthButton: Locator;
  readonly budgetPageMenuButton: Locator;
  readonly budgetTableHeader: Locator;
  readonly toBudgetButton: Locator;
  readonly overbudgetedButton: Locator;
  readonly savedButton: Locator;
  readonly projectedSavingsButton: Locator;
  readonly overspentButton: Locator;
  readonly budgetedHeaderButton: Locator;
  readonly spentHeaderButton: Locator;
  readonly budgetTable: Locator;
  readonly categoryRows: Locator;
  readonly categoryNames: Locator;
  readonly categoryGroupRows: Locator;
  readonly categoryGroupNames: Locator;

  constructor(page: Page) {
    this.page = page;

    // Page header locators

    this.heading = page.getByRole('heading');
    this.selectedBudgetMonthButton = page.getByRole('button', {
      name: /^Select month:/,
    });
    this.budgetPageMenuButton = page.getByRole('button', {
      name: 'More options',
    });

    // Budget table locators

    this.budgetTableHeader = page.getByTestId('budget-table-header');

    // Envelope budget summary buttons
    this.toBudgetButton = this.budgetTableHeader.getByRole('button', {
      name: 'To Budget',
    });
    this.overbudgetedButton = this.budgetTableHeader.getByRole('button', {
      name: 'Overbudgeted',
    });

    // Tracking budget summary buttons
    this.savedButton = this.budgetTableHeader.getByRole('button', {
      name: 'Saved',
    });
    this.projectedSavingsButton = this.budgetTableHeader.getByRole('button', {
      name: 'Projected savings',
    });
    this.overspentButton = this.budgetTableHeader.getByRole('button', {
      name: 'Overspent',
    });

    this.budgetedHeaderButton = this.budgetTableHeader.getByRole('button', {
      name: 'Budgeted',
    });
    this.spentHeaderButton = this.budgetTableHeader.getByRole('button', {
      name: 'Spent',
    });

    this.budgetTable = page.getByTestId('budget-table');

    this.categoryRows = this.budgetTable
      .getByTestId('budget-groups')
      .getByTestId('category-row');

    this.categoryNames = this.categoryRows.getByTestId('category-name');

    this.categoryGroupRows = this.budgetTable
      .getByTestId('budget-groups')
      .getByTestId('category-group-row');

    this.categoryGroupNames = this.categoryGroupRows.getByTestId(
      'category-group-name',
    );
  }

  async determineBudgetType() {
    return (await this.#getButtonForEnvelopeBudgetSummary({
      throwIfNotFound: false,
    })) !== null
      ? 'Envelope'
      : 'Tracking';
  }

  async waitFor(...options: Parameters<Locator['waitFor']>) {
    await this.budgetTable.waitFor(...options);
  }

  async toggleVisibleColumns({
    maxAttempts = 3,
  }: { maxAttempts?: number } = {}) {
    for (let i = 0; i < maxAttempts; i++) {
      if (await this.budgetedHeaderButton.isVisible()) {
        await this.budgetedHeaderButton.click();
        return;
      }
      if (await this.spentHeaderButton.isVisible()) {
        await this.spentHeaderButton.click();
        return;
      }
      await this.page.waitForTimeout(1000);
    }

    throw new Error('Budgeted/Spent columns could not be located on the page.');
  }

  async getSelectedMonth() {
    // "Select month: January/2017"
    const label =
      await this.selectedBudgetMonthButton.getAttribute('aria-label');
    const [monthName, year] = label?.split(': ')[1]?.split('/') ?? [];
    const monthNumber = new Date(`${monthName} 1, ${year}`).getMonth() + 1;

    if (!monthNumber) {
      throw new Error('Failed to get the selected month.');
    }

    return `${year}-${String(monthNumber).padStart(2, '0')}`;
  }

  async openBudgetPageMenu() {
    await this.budgetPageMenuButton.click();
  }

  async getCategoryGroupNameForRow(idx: number) {
    const groupNameText = await this.categoryGroupNames.nth(idx).textContent();
    if (!groupNameText) {
      throw new Error(`Failed to get category group name for row ${idx}.`);
    }
    return groupNameText;
  }

  async #getButtonForCategoryGroup(categoryGroupName: string | RegExp) {
    return this.categoryGroupRows.getByRole('button', {
      name: categoryGroupName,
      exact: true,
    });
  }

  async openCategoryGroupMenu(categoryGroupName: string | RegExp) {
    const categoryGroupButton =
      await this.#getButtonForCategoryGroup(categoryGroupName);
    await categoryGroupButton.click();

    return new CategoryGroupMenuModal(this.page.getByRole('dialog'));
  }

  async getCategoryNameForRow(idx: number) {
    const categoryNameText = await this.categoryNames.nth(idx).textContent();
    if (!categoryNameText) {
      throw new Error(`Failed to get category name for row ${idx}.`);
    }
    return categoryNameText;
  }

  async #getButtonForCategory(categoryName: string | RegExp) {
    return this.categoryRows.getByRole('button', {
      name: categoryName,
      exact: true,
    });
  }

  async openCategoryMenu(categoryName: string | RegExp) {
    const categoryButton = await this.#getButtonForCategory(categoryName);
    await categoryButton.click();

    return new CategoryMenuModal(this.page.getByRole('dialog'));
  }

  async #getButtonForCell(
    buttonType: 'Budgeted' | 'Spent',
    categoryName: string,
  ) {
    const buttonSelector =
      buttonType === 'Budgeted'
        ? `Open budget menu for ${categoryName} category`
        : `Show transactions for ${categoryName} category`;

    let button = this.budgetTable.getByRole('button', { name: buttonSelector });

    if (await button.isVisible()) {
      return button;
    }

    await this.toggleVisibleColumns();
    button = this.budgetTable.getByRole('button', { name: buttonSelector });

    if (await button.isVisible()) {
      return button;
    }

    throw new Error(
      `${buttonType} button for category ${categoryName} could not be located on the page.`,
    );
  }

  async getButtonForBudgeted(categoryName: string) {
    return await this.#getButtonForCell('Budgeted', categoryName);
  }

  async getButtonForSpent(categoryName: string) {
    return await this.#getButtonForCell('Spent', categoryName);
  }

  async openBudgetMenu(categoryName: string) {
    const budgetedButton = await this.getButtonForBudgeted(categoryName);
    await budgetedButton.click();

    return new BudgetMenuModal(this.page.getByRole('dialog'));
  }

  async openSpentPage(categoryName: string) {
    const spentButton = await this.getButtonForSpent(categoryName);
    await spentButton.click();

    return new MobileAccountPage(this.page);
  }

  async openBalanceMenu(categoryName: string) {
    const balanceButton = this.budgetTable.getByRole('button', {
      name: `Open balance menu for ${categoryName} category`,
    });

    if (await balanceButton.isVisible()) {
      await balanceButton.click();
      return new BalanceMenuModal(this.page.getByRole('dialog'));
    } else {
      throw new Error(
        `Balance button for category ${categoryName} not found or not visible.`,
      );
    }
  }

  // Picks a month in the panel under the page header.
  async selectMonth(month: string) {
    const [year, monthNumber] = month.split('-').map(Number);
    const fullName = new Date(year, monthNumber - 1).toLocaleString('en-US', {
      month: 'long',
      year: 'numeric',
    });
    const currentYear = Number((await this.getSelectedMonth()).slice(0, 4));

    await this.selectedBudgetMonthButton.click();
    for (let shown = currentYear; shown > year; shown--) {
      await this.page.getByRole('button', { name: 'Previous' }).click();
    }
    for (let shown = currentYear; shown < year; shown++) {
      await this.page.getByRole('button', { name: 'Next' }).click();
    }
    await this.page.getByRole('button', { name: fullName }).click();
    await expect.poll(() => this.getSelectedMonth()).toBe(month);

    return month;
  }

  async goToPreviousMonth() {
    return this.selectMonth(
      monthUtils.prevMonth(await this.getSelectedMonth()),
    );
  }

  async goToNextMonth() {
    return this.selectMonth(
      monthUtils.nextMonth(await this.getSelectedMonth()),
    );
  }

  async #getButtonForEnvelopeBudgetSummary({
    throwIfNotFound = true,
  }: { throwIfNotFound?: boolean } = {}) {
    const button = this.toBudgetButton.or(this.overbudgetedButton).first();
    try {
      await button.waitFor();
    } catch (err) {
      if (!throwIfNotFound) return null;
      throw err;
    }
    return button;
  }

  async openEnvelopeBudgetSummary() {
    const budgetSummaryButton = await this.#getButtonForEnvelopeBudgetSummary();
    if (!budgetSummaryButton) {
      throw new Error('Envelope budget summary button not found.');
    }
    await budgetSummaryButton.click();

    return new EnvelopeBudgetSummaryModal(this.page.getByRole('dialog'));
  }

  async #getButtonForTrackingBudgetSummary({
    throwIfNotFound = true,
  }: { throwIfNotFound?: boolean } = {}) {
    const button = this.savedButton
      .or(this.projectedSavingsButton)
      .or(this.overspentButton)
      .first();
    try {
      await button.waitFor();
    } catch (err) {
      if (!throwIfNotFound) return null;
      throw err;
    }
    return button;
  }

  async openTrackingBudgetSummary() {
    const budgetSummaryButton = await this.#getButtonForTrackingBudgetSummary();
    if (!budgetSummaryButton) {
      throw new Error('Tracking budget summary button not found.');
    }
    await budgetSummaryButton.click();

    return new TrackingBudgetSummaryModal(this.page.getByRole('dialog'));
  }
}
