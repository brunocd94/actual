import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocation } from 'react-router';

import { View } from '@myfinances/components/view';
import type { DashboardPageEntity } from '@myfinances/core/types/models';

import { MobilePageHeader, Page } from '#components/Page';
import { useDashboardPageWidgets } from '#hooks/useDashboardPages';
import { useSelectedMonth } from '#hooks/useSelectedMonth';

import { BalanceTrendView } from './home/BalanceTrendView';
import { CreditCardsView } from './home/CreditCardsView';
import { DueView } from './home/DueView';
import { ExpensesView } from './home/ExpensesView';
import { FreeToSpendView } from './home/FreeToSpendView';
import { HomeViews } from './home/HomeViews';
import type { HomeViewDefinition } from './home/HomeViews';
import { InstallmentsView } from './home/InstallmentsView';
import { SpendingPaceView } from './home/SpendingPaceView';
import { SubscriptionsView } from './home/SubscriptionsView';
import { TopExpensesView } from './home/TopExpensesView';
import {
  HomePendingButton,
  HomeProfileButton,
  HomeSettingsButton,
} from './HomeActions';
import { HomeMonthlyComparison } from './HomeMonthlyComparison';
import { HomeMonthPicker } from './HomeMonthPicker';
import { HomeRefresh } from './HomeRefresh';
import { HomeSummary } from './HomeSummary';
import { LoadingIndicator } from './LoadingIndicator';

type OverviewProps = {
  dashboard: DashboardPageEntity;
};

export function Overview({ dashboard }: OverviewProps) {
  const { t } = useTranslation();
  const [refreshCount, setRefreshCount] = useState(0);
  const [selectedMonth, setSelectedMonth] = useSelectedMonth();

  const { data: dashboardWidgets = [], isPending: isWidgetsLoading } =
    useDashboardPageWidgets(dashboard.id);

  const location = useLocation();
  sessionStorage.setItem('url', location.pathname);

  if (isWidgetsLoading) {
    return <LoadingIndicator message={t('Loading reports...')} />;
  }

  // Stored as a widget, which keeps its place in a saved home layout.
  const expenseViews: HomeViewDefinition[] = dashboardWidgets
    .filter(widget => widget.type === 'sankey-card')
    .map(widget => ({
      id: `widget:${widget.id}`,
      name: t('Despesas por categoria'),
      description: t('Para onde foi o dinheiro do mês.'),
      isDefault: true,
      render: () => <ExpensesView key={selectedMonth} month={selectedMonth} />,
    }));

  const views: HomeViewDefinition[] = [
    {
      id: 'free-to-spend',
      name: t('Previsão de saldo ao final do mês'),
      description: t('O saldo com o que ainda falta entrar e sair no mês.'),
      isDefault: true,
      render: () => (
        <FreeToSpendView key={selectedMonth} month={selectedMonth} />
      ),
    },
    {
      id: 'cards',
      name: t('Resumo dos cartões'),
      description: t('A pagar, limite usado e disponível de cada cartão.'),
      isDefault: true,
      render: () => <CreditCardsView />,
    },
    {
      id: 'installments',
      name: t('Parcelas futuras'),
      description: t('Quanto já está comprometido nos próximos meses.'),
      isDefault: true,
      render: () => <InstallmentsView />,
    },
    {
      id: 'subscriptions',
      name: t('Lançamentos fixos'),
      description: t('Os lançamentos fixos do mês e o que já foi efetivado.'),
      isDefault: true,
      render: () => (
        <SubscriptionsView key={selectedMonth} month={selectedMonth} />
      ),
    },
    {
      id: 'pace',
      name: t('Ritmo de gastos'),
      description: t('Os últimos 3 meses, até o mesmo dia.'),
      isDefault: true,
      render: () => <SpendingPaceView />,
    },
    {
      id: 'comparison',
      name: t('Comparação mensal'),
      description: t('Receitas e despesas dos últimos 3 meses.'),
      isDefault: true,
      render: () => (
        <HomeMonthlyComparison key={selectedMonth} month={selectedMonth} />
      ),
    },
    ...expenseViews,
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
      padding={0}
    >
      <HomeRefresh onRefreshed={() => setRefreshCount(count => count + 1)}>
        {/* Drawn again after a refresh, so every number is read once more. */}
        <View key={refreshCount} style={{ flexShrink: 0, gap: 4, padding: 10 }}>
          <HomeSummary key={selectedMonth} month={selectedMonth} />
          {/* Kept in place: what is late must not be arranged out of sight. */}
          <DueView />
          <HomeViews views={views} />
        </View>
      </HomeRefresh>
    </Page>
  );
}
