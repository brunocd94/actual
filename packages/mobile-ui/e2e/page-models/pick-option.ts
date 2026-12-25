import type { Locator } from '@playwright/test';

// Picks from one of the app's selection sheets: by the label shown, by the
// option's value, or by its position.
export async function pickOption(
  field: Locator,
  option: string | { value: string } | { index: number },
) {
  await field.click();
  const sheet = field.page().getByRole('dialog').last();
  const target =
    typeof option === 'string'
      ? sheet.getByRole('button', { name: option, exact: true })
      : 'value' in option
        ? sheet.locator(`[data-value="${option.value}"]`)
        : sheet.locator('[data-value]').nth(option.index);
  await target.click();
}
