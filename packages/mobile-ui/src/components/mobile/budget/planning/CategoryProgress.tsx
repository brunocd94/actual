import { Trans } from 'react-i18next';

import { theme } from '@actual-app/components/theme';
import { View } from '@actual-app/components/view';
import * as monthUtils from '@actual-app/core/shared/months';
import type { CategoryEntity } from '@actual-app/core/types/models';

import { useSheetValue } from '#hooks/useSheetValue';
import { useSyncedPref } from '#hooks/useSyncedPref';
import { envelopeBudget, trackingBudget } from '#spreadsheet/bindings';
import { getPaceOverrun } from '#util/planning';

import { Money } from './Money';

export function CategoryProgress({
  category,
  month,
}: {
  category: CategoryEntity;
  month: string;
}) {
  const [budgetType = 'envelope'] = useSyncedPref('budgetType');
  const bindings = budgetType === 'tracking' ? trackingBudget : envelopeBudget;
  const budgeted =
    useSheetValue<'envelope-budget', 'budget'>(
      bindings.catBudgeted(category.id),
    ) ?? 0;
  const spent = -(
    useSheetValue<'envelope-budget', 'sum-amount'>(
      bindings.catSumAmount(category.id),
    ) ?? 0
  );

  if (spent <= 0 && budgeted <= 0) {
    return null;
  }

  const ratio = budgeted > 0 ? Math.max(0, spent) / budgeted : 1.01;
  const overrun = monthUtils.isCurrentMonth(month)
    ? getPaceOverrun({ spent, budgeted, today: monthUtils.currentDay() })
    : 0;

  return (
    <View style={{ padding: '0 5px 6px', gap: 3 }}>
      <View
        data-testid="category-progress"
        style={{
          height: 4,
          borderRadius: 2,
          overflow: 'hidden',
          backgroundColor: theme.pillBackground,
        }}
      >
        <View
          style={{
            width: `${Math.min(1, ratio) * 100}%`,
            height: '100%',
            backgroundColor:
              ratio > 1
                ? theme.reportsNumberNegative
                : ratio >= 0.8
                  ? theme.warningBorder
                  : theme.reportsNumberPositive,
          }}
        />
      </View>
      {overrun > 0 && (
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'baseline',
            gap: 4,
            fontSize: 11,
            color: theme.warningText,
          }}
        >
          <Trans>Nesse ritmo, vai estourar em</Trans>
          <Money value={overrun} />
        </View>
      )}
    </View>
  );
}
