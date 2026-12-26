import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router';

import { View } from '@myfinances/components/view';
import { useQuery } from '@tanstack/react-query';

import { budgetBoundsQueries } from '#budget';
import { clampMonth } from '#components/budget/MonthsContext';
import { MobileBackButton } from '#components/mobile/MobileBackButton';
import { MobileMonthPicker } from '#components/mobile/MobileMonthPicker';
import { MobilePageHeader, Page } from '#components/Page';
import { useSelectedMonth } from '#hooks/useSelectedMonth';

import { EvolutionView } from './planning/EvolutionView';
import { ForecastView } from './planning/ForecastView';
import { isPlanningView, PlanningTabs } from './planning/PlanningTabs';
import { TimelineView } from './planning/TimelineView';

export function BudgetPage() {
  const { t } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();
  const viewParam = searchParams.get('view');
  const view = isPlanningView(viewParam) ? viewParam : 'timeline';

  const [startMonth, setStartMonthPref] = useSelectedMonth();
  const { data: bounds } = useQuery(budgetBoundsQueries.bounds());
  const monthBounds = bounds ?? { start: startMonth, end: startMonth };
  // Reopening another budget can leave the selected month out of range.
  const month = bounds ? clampMonth(startMonth, bounds) : startMonth;

  return (
    <Page
      padding={0}
      header={
        <MobilePageHeader
          title={t('Planejamento')}
          leftContent={<MobileBackButton />}
        />
      }
    >
      {/* The month stays on top, as in the accounts and cards tabs. */}
      {view === 'timeline' && (
        <View style={{ flexShrink: 0, padding: '10px 10px 0' }}>
          <MobileMonthPicker
            month={month}
            minDate={monthBounds.start}
            maxDate={monthBounds.end}
            onChange={setStartMonthPref}
          />
        </View>
      )}
      <PlanningTabs
        view={view}
        onChange={next => setSearchParams({ view: next }, { replace: true })}
      />
      {view === 'timeline' && <TimelineView month={month} />}
      {view === 'forecast' && <ForecastView />}
      {view === 'evolution' && <EvolutionView />}
    </Page>
  );
}
