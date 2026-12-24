import { ErrorBoundary } from 'react-error-boundary';
import { Trans, useTranslation } from 'react-i18next';
import { useLocation } from 'react-router';

import { View } from '@actual-app/components/view';
import * as monthUtils from '@actual-app/core/shared/months';
import type {
  DashboardPageEntity,
  DashboardWidgetEntity,
} from '@actual-app/core/types/models';

import { MobilePageHeader, Page } from '#components/Page';
import { useAccounts } from '#hooks/useAccounts';
import { useDashboardPageWidgets } from '#hooks/useDashboardPages';
import { useFeatureFlag } from '#hooks/useFeatureFlag';
import { useLocalPref } from '#hooks/useLocalPref';
import { useReports } from '#hooks/useReports';
import { useSyncedPref } from '#hooks/useSyncedPref';
import { useUpdateDashboardWidgetMutation } from '#reports/mutations';

import './overview.scss';
import { BalanceTrendView } from './home/BalanceTrendView';
import { HomeViews } from './home/HomeViews';
import type { HomeViewDefinition } from './home/HomeViews';
import { SavingsView } from './home/SavingsView';
import { TopExpensesView } from './home/TopExpensesView';
import { UpcomingView } from './home/UpcomingView';
import {
  HomePendingButton,
  HomeProfileButton,
  HomeSettingsButton,
} from './HomeActions';
import { HomeMonthlyComparison } from './HomeMonthlyComparison';
import { HomeMonthPicker } from './HomeMonthPicker';
import { HomeSummary } from './HomeSummary';
import { LoadingIndicator } from './LoadingIndicator';
import { AgeOfMoneyCard } from './reports/AgeOfMoneyCard';
import { CalendarCard } from './reports/CalendarCard';
import { CashFlowCard } from './reports/CashFlowCard';
import { CreditCardSummaryCard } from './reports/CreditCardSummaryCard';
import { CrossoverCard } from './reports/CrossoverCard';
import { CustomReportListCards } from './reports/CustomReportListCards';
import { MarkdownCard } from './reports/MarkdownCard';
import { MissingReportCard } from './reports/MissingReportCard';
import { NetWorthCard } from './reports/NetWorthCard';
import { SankeyCard } from './reports/SankeyCard';
import { SpendingCard } from './reports/SpendingCard';
import { SummaryCard } from './reports/SummaryCard';

// Height of one row of a saved dashboard view, in pixels.
const ROW_HEIGHT = 110;

type OverviewProps = {
  dashboard: DashboardPageEntity;
};

export function Overview({ dashboard }: OverviewProps) {
  const { t } = useTranslation();
  const [_firstDayOfWeekIdx] = useSyncedPref('firstDayOfWeekIdx');
  const firstDayOfWeekIdx = _firstDayOfWeekIdx || '0';
  const [balanceMonth, setSelectedMonth] = useLocalPref('ui.balanceMonth');
  const selectedMonth = balanceMonth ?? monthUtils.currentMonth();

  const { data: customReports = [], isPending: isCustomReportsLoading } =
    useReports();
  const sankeyFeatureFlag = useFeatureFlag('sankeyReport');
  const { data: dashboardWidgets = [], isPending: isWidgetsLoading } =
    useDashboardPageWidgets(dashboard.id);
  const { data: accounts = [] } = useAccounts();

  const location = useLocation();
  sessionStorage.setItem('url', location.pathname);

  const updateDashboardWidgetMutation = useUpdateDashboardWidgetMutation();
  const onMetaChange = (id: string, meta: DashboardWidgetEntity['meta']) => {
    updateDashboardWidgetMutation.mutate({ widget: { id, meta } });
  };

  if (isCustomReportsLoading || isWidgetsLoading) {
    return <LoadingIndicator message={t('Loading reports...')} />;
  }

  const customReportMap = new Map(
    customReports.map(report => [report.id, report]),
  );
  const widgetNames: Partial<Record<DashboardWidgetEntity['type'], string>> = {
    'cash-flow-card': t('Monthly balance'),
    'sankey-card': t('Expenses by category'),
    'credit-card-summary-card': t('Credit card invoices'),
    'net-worth-card': t('Net worth graph'),
    'crossover-card': t('Crossover point'),
    'age-of-money-card': t('Age of Money'),
    'spending-card': t('Spending analysis'),
    'markdown-card': t('Text widget'),
    'summary-card': t('Summary card'),
    'calendar-card': t('Calendar card'),
  };

  function renderWidget(widget: DashboardWidgetEntity, isArranging: boolean) {
    return (
      <View
        style={{
          position: 'relative',
          flexShrink: 0,
          height: widget.height * ROW_HEIGHT,
        }}
      >
        <ErrorBoundary
          fallbackRender={() => (
            <MissingReportCard widgetId={widget.id} isEditing={isArranging}>
              <Trans>This widget has failed to load.</Trans>
            </MissingReportCard>
          )}
        >
          {widget.type === 'net-worth-card' ? (
            <NetWorthCard
              widgetId={widget.id}
              isEditing={isArranging}
              accounts={accounts}
              meta={widget.meta}
              onMetaChange={newMeta => onMetaChange(widget.id, newMeta)}
            />
          ) : widget.type === 'crossover-card' ? (
            <CrossoverCard
              widgetId={widget.id}
              isEditing={isArranging}
              accounts={accounts}
              meta={widget.meta}
              onMetaChange={newMeta => onMetaChange(widget.id, newMeta)}
            />
          ) : widget.type === 'age-of-money-card' ? (
            <AgeOfMoneyCard
              widgetId={widget.id}
              isEditing={isArranging}
              meta={widget.meta}
              onMetaChange={newMeta => onMetaChange(widget.id, newMeta)}
            />
          ) : widget.type === 'cash-flow-card' ? (
            <CashFlowCard
              widgetId={widget.id}
              isEditing={isArranging}
              meta={widget.meta}
              onMetaChange={newMeta => onMetaChange(widget.id, newMeta)}
            />
          ) : widget.type === 'credit-card-summary-card' ? (
            <CreditCardSummaryCard
              widgetId={widget.id}
              isEditing={isArranging}
            />
          ) : widget.type === 'spending-card' ? (
            <SpendingCard
              widgetId={widget.id}
              isEditing={isArranging}
              meta={widget.meta}
              onMetaChange={newMeta => onMetaChange(widget.id, newMeta)}
            />
          ) : widget.type === 'markdown-card' ? (
            <MarkdownCard
              widgetId={widget.id}
              isEditing={isArranging}
              meta={widget.meta}
              onMetaChange={newMeta => onMetaChange(widget.id, newMeta)}
            />
          ) : widget.type === 'custom-report' ? (
            <CustomReportListCards
              widgetId={widget.id}
              isEditing={isArranging}
              report={customReportMap.get(widget.meta.id)}
            />
          ) : widget.type === 'summary-card' ? (
            <SummaryCard
              widgetId={widget.id}
              isEditing={isArranging}
              meta={widget.meta}
              onMetaChange={newMeta => onMetaChange(widget.id, newMeta)}
            />
          ) : widget.type === 'calendar-card' ? (
            <CalendarCard
              widgetId={widget.id}
              isEditing={isArranging}
              meta={widget.meta}
              firstDayOfWeekIdx={firstDayOfWeekIdx}
              onMetaChange={newMeta => onMetaChange(widget.id, newMeta)}
            />
          ) : widget.type === 'sankey-card' && sankeyFeatureFlag ? (
            <SankeyCard
              widgetId={widget.id}
              isEditing={isArranging}
              meta={widget.meta}
              onMetaChange={newMeta => onMetaChange(widget.id, newMeta)}
            />
          ) : null}
        </ErrorBoundary>
      </View>
    );
  }

  const widgetViews: HomeViewDefinition[] = [...dashboardWidgets]
    .filter(
      widget =>
        widget.type !== 'balance-forecast-card' &&
        // The monthly comparison already shows the monthly balance.
        widget.type !== 'cash-flow-card' &&
        widget.type !== 'budget-analysis-card',
    )
    .sort((a, b) => a.y - b.y || a.x - b.x)
    .map(widget => {
      const name =
        widget.type === 'custom-report'
          ? (customReportMap.get(widget.meta.id)?.name ?? t('Custom report'))
          : (widgetNames[widget.type] ?? widget.type);
      return {
        id: `widget:${widget.id}`,
        name,
        description: t('Relatório detalhado, abre ao tocar.'),
        // The invoices are already summed up at the top of the screen.
        isDefault: widget.type !== 'credit-card-summary-card',
        render: isArranging => renderWidget(widget, isArranging),
      };
    });

  const views: HomeViewDefinition[] = [
    {
      id: 'comparison',
      name: t('Comparação mensal'),
      description: t('Receitas e despesas dos últimos 3 meses.'),
      isDefault: true,
      render: () => (
        <HomeMonthlyComparison key={selectedMonth} month={selectedMonth} />
      ),
    },
    {
      id: 'upcoming',
      name: t('Próximos vencimentos'),
      description: t('Lançamentos fixos atrasados ou dos próximos 30 dias.'),
      isDefault: true,
      render: () => <UpcomingView />,
    },
    ...widgetViews,
    {
      id: 'top-expenses',
      name: t('Maiores despesas do mês'),
      description: t('Os cinco maiores gastos, para achar o que pesou.'),
      isDefault: false,
      isSuggested: true,
      render: () => (
        <TopExpensesView key={selectedMonth} month={selectedMonth} />
      ),
    },
    {
      id: 'savings',
      name: t('Sobra por mês'),
      description: t(
        'Quanto sobrou da receita em cada um dos últimos 6 meses.',
      ),
      isDefault: false,
      isSuggested: true,
      render: () => <SavingsView key={selectedMonth} month={selectedMonth} />,
    },
    {
      id: 'balance-trend',
      name: t('Evolução do saldo'),
      description: t('Saldo das contas no fim de cada um dos últimos 6 meses.'),
      isDefault: false,
      isSuggested: true,
      render: () => (
        <BalanceTrendView key={selectedMonth} month={selectedMonth} />
      ),
    },
  ];

  return (
    <Page
      header={
        <MobilePageHeader
          title={
            <HomeMonthPicker
              month={selectedMonth}
              onChange={setSelectedMonth}
            />
          }
          leftContent={<HomeProfileButton />}
          rightContent={
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <HomePendingButton />
              <HomeSettingsButton />
            </View>
          }
        />
      }
      padding={10}
    >
      <View style={{ flexShrink: 0, gap: 4 }}>
        <HomeSummary key={selectedMonth} month={selectedMonth} />
        <HomeViews views={views} />
      </View>
    </Page>
  );
}
