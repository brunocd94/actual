import { Menu } from '@actual-app/components/menu';
import { describe, expect, it } from 'vitest';

import { getDashboardWidgetItems } from './getDashboardWidgetItems';

function getNames(items: ReturnType<typeof getDashboardWidgetItems>) {
  return items.filter(item => item !== Menu.line).map(item => item.name);
}

describe('getDashboardWidgetItems', () => {
  it('does not offer retired forecast and budget analysis reports', () => {
    const items = getDashboardWidgetItems({
      t: value => value,
      customReports: [],
      formulaMode: false,
      crossoverReportEnabled: false,
    });

    expect(getNames(items)).not.toContain('balance-forecast-card');
    expect(getNames(items)).not.toContain('budget-analysis-card');
  });

  it('keeps custom report entries after a divider', () => {
    const items = getDashboardWidgetItems({
      t: value => value,
      customReports: [{ id: 'abc', name: 'Custom Budget Review' }],
      formulaMode: false,
      crossoverReportEnabled: false,
    });

    expect(items).toContain(Menu.line);
    expect(getNames(items)).toContain('custom-report-abc');
  });
});
