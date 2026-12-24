import React, { useEffect, useEffectEvent, useRef } from 'react';
import { ErrorBoundary } from 'react-error-boundary';
import { useTranslation } from 'react-i18next';
import { Navigate, Route, Routes, useHref, useLocation } from 'react-router';

import { theme } from '@actual-app/components/theme';
import { View } from '@actual-app/components/view';
import * as undo from '@actual-app/core/platform/client/undo';

import { getLatestAppVersion, sync } from '#app/appSlice';
import { ProtectedRoute } from '#auth/ProtectedRoute';
import { Permissions } from '#auth/types';
import { useAutomaticBankSync } from '#hooks/useAutomaticBankSync';
import { useGlobalPref } from '#hooks/useGlobalPref';
import { useLocalPref } from '#hooks/useLocalPref';
import { useMetaThemeColor } from '#hooks/useMetaThemeColor';
import { ScrollProvider } from '#hooks/useScrollListener';
import { addNotification } from '#notifications/notificationsSlice';
import { useDispatch, useSelector } from '#redux';

import { UserAccessPage } from './admin/UserAccess/UserAccessPage';
import { UserDirectoryPage } from './admin/UserDirectory/UserDirectoryPage';
import { BankSyncStatus } from './BankSyncStatus';
import { ContextMenu } from './ContextMenu';
import { EnableBankingCallback } from './EnableBankingCallback';
import { FeatureErrorFallback } from './FeatureErrorFallback';
import { MonthlyBalancePage } from './mobile/balance/MonthlyBalancePage';
import { MobileBankSyncAccountEditPage } from './mobile/banksync/MobileBankSyncAccountEditPage';
import { FinancialCalculatorPage } from './mobile/calculator/FinancialCalculatorPage';
import { MobileCategoriesPage } from './mobile/categories/MobileCategoriesPage';
import { FixedCardExpensesPage } from './mobile/credit-cards/FixedCardExpensesPage';
import { InvoiceCleanupPage } from './mobile/credit-cards/InvoiceCleanupPage';
import { MobileCreditCardsPage } from './mobile/credit-cards/MobileCreditCardsPage';
import { DiagnosticsPage } from './mobile/diagnostics/DiagnosticsPage';
import { FixedEntriesPage } from './mobile/fixed/FixedEntriesPage';
import { FixedEntryEditPage } from './mobile/fixed/FixedEntryEditPage';
import { MobileNavTabs } from './mobile/MobileNavTabs';
import { PendingPage } from './mobile/pending/PendingPage';
import { ExpenseChartPage } from './mobile/reports/ExpenseChartPage';
import { MoveTransactionsPage } from './mobile/transactions/MoveTransactionsPage';
import { TransactionEdit } from './mobile/transactions/TransactionEdit';
import { Notifications } from './Notifications';
import { MobilePageHeaderProvider, MobilePageHeaderSlot } from './Page';
import { Reports } from './reports';
import { ReportsDashboardRouter } from './reports/ReportsDashboardRouter';
import { NarrowAlternate } from './responsive';
import { useMultiuserEnabled } from './ServerContext';
import {
  GeneralSettings,
  GoogleDriveBackupSettingsPage,
  Settings,
  SettingsIndex,
} from './settings';
import { SidebarMenuRoute } from './sidebar/SidebarMenuRoute';
import { StartPageRedirect } from './StartPageRedirect';
import { Titlebar } from './Titlebar';

function RouterBehaviors() {
  const location = useLocation();
  const href = useHref(location);
  useEffect(() => {
    undo.setUndoState('url', href);
  }, [href]);

  return null;
}

export function FinancesApp() {
  useMetaThemeColor(theme.mobileViewTheme);

  const location = useLocation();
  const dispatch = useDispatch();
  const { t } = useTranslation();

  const versionInfo = useSelector(state => state.app.versionInfo);
  const [notifyWhenUpdateIsAvailable] = useGlobalPref(
    'notifyWhenUpdateIsAvailable',
  );
  const [lastUsedVersion, setLastUsedVersion] = useLocalPref(
    'flags.updateNotificationShownForVersion',
  );

  const multiuserEnabled = useMultiuserEnabled();

  useAutomaticBankSync();

  const init = useEffectEvent(() => {
    // Wait a little bit to make sure the sync button will get the
    // sync start event. This can be improved later.
    setTimeout(async () => {
      await dispatch(sync());
    }, 100);

    async function run() {
      await global.Actual.waitForUpdateReadyForDownload(); // This will only resolve when an update is ready
      dispatch(
        addNotification({
          notification: {
            type: 'message',
            title: t('A new version of My Finances is available!'),
            message: t(
              'Click the button below to reload and apply the update.',
            ),
            sticky: true,
            id: 'update-reload-notification',
            button: {
              title: t('Update now'),
              action: async () => {
                await global.Actual.applyAppUpdate();
              },
            },
          },
        }),
      );
    }

    void run();
  });

  useEffect(() => init(), []);

  useEffect(() => {
    void dispatch(getLatestAppVersion());
  }, [dispatch]);

  useEffect(() => {
    if (notifyWhenUpdateIsAvailable && versionInfo) {
      if (
        versionInfo.isOutdated &&
        lastUsedVersion !== versionInfo.latestVersion
      ) {
        dispatch(
          addNotification({
            notification: {
              type: 'message',
              title: t('A new version of My Finances is available!'),
              message:
                (import.meta.env.REACT_APP_IS_PIKAPODS ?? '').toLowerCase() ===
                'true'
                  ? t(
                      'A new version of My Finances is available! Your Pikapods instance will be automatically updated in the next few days - no action needed.',
                    )
                  : t(
                      'Version {{latestVersion}} of My Finances was recently released.',
                      { latestVersion: versionInfo.latestVersion },
                    ),
              sticky: true,
              id: 'update-notification',
              onClose: () => {
                setLastUsedVersion(versionInfo.latestVersion);
              },
            },
          }),
        );
      }
    }
  }, [
    dispatch,
    lastUsedVersion,
    notifyWhenUpdateIsAvailable,
    setLastUsedVersion,
    t,
    versionInfo,
  ]);

  const scrollableRef = useRef<HTMLDivElement>(null);

  return (
    <View style={{ height: '100%' }}>
      <RouterBehaviors />
      <ContextMenu />
      <View
        style={{
          flexDirection: 'row',
          backgroundColor: theme.pageBackground,
          flex: 1,
        }}
      >
        <View
          style={{
            color: theme.pageText,
            backgroundColor: theme.pageBackground,
            flex: 1,
            overflow: 'hidden',
            width: '100%',
          }}
        >
          <ScrollProvider scrollableRef={scrollableRef}>
            <MobilePageHeaderProvider>
              <View
                ref={scrollableRef}
                style={{
                  flex: 1,
                  overflow: 'auto',
                  position: 'relative',
                }}
              >
                <Titlebar
                  style={{
                    WebkitAppRegion: 'drag',
                    position: 'absolute',
                    top: 0,
                    left: 0,
                    right: 0,
                    zIndex: 1000,
                  }}
                />
                <Notifications />
                <BankSyncStatus />
                <MobilePageHeaderSlot />

                <Routes>
                  <Route path="/" element={<StartPageRedirect />} />

                  <Route path="/reports/*" element={<Reports />} />

                  <Route
                    path="/home"
                    element={
                      <ErrorBoundary
                        FallbackComponent={FeatureErrorFallback}
                        resetKeys={[location.pathname]}
                      >
                        <ReportsDashboardRouter />
                      </ErrorBoundary>
                    }
                  />

                  <Route
                    path="/budget"
                    element={
                      <ErrorBoundary
                        FallbackComponent={FeatureErrorFallback}
                        resetKeys={[location.pathname]}
                      >
                        <NarrowAlternate name="Budget" />
                      </ErrorBoundary>
                    }
                  />

                  <Route
                    path="/schedules"
                    element={
                      <SidebarMenuRoute id="schedules">
                        <ErrorBoundary
                          FallbackComponent={FeatureErrorFallback}
                          resetKeys={[location.pathname]}
                        >
                          <NarrowAlternate name="Schedules" />
                        </ErrorBoundary>
                      </SidebarMenuRoute>
                    }
                  />
                  <Route path="/fixed" element={<FixedEntriesPage />} />
                  <Route path="/fixed/:id" element={<FixedEntryEditPage />} />
                  <Route
                    path="/recurring-transfers"
                    element={<Navigate to="/fixed?tab=transfer" replace />}
                  />
                  <Route
                    path="/schedules/:id"
                    element={
                      <ErrorBoundary
                        FallbackComponent={FeatureErrorFallback}
                        resetKeys={[location.pathname]}
                      >
                        <NarrowAlternate name="ScheduleEdit" />
                      </ErrorBoundary>
                    }
                  />

                  <Route
                    path="/rules/:id"
                    element={
                      <ErrorBoundary
                        FallbackComponent={FeatureErrorFallback}
                        resetKeys={[location.pathname]}
                      >
                        <NarrowAlternate name="RuleEdit" />
                      </ErrorBoundary>
                    }
                  />
                  <Route
                    path="/bank-sync/account/:accountId/edit"
                    element={
                      <ErrorBoundary
                        FallbackComponent={FeatureErrorFallback}
                        resetKeys={[location.pathname]}
                      >
                        <MobileBankSyncAccountEditPage />
                      </ErrorBoundary>
                    }
                  />
                  <Route
                    path="/tags/:id"
                    element={
                      <ErrorBoundary
                        FallbackComponent={FeatureErrorFallback}
                        resetKeys={[location.pathname]}
                      >
                        <NarrowAlternate name="TagEdit" />
                      </ErrorBoundary>
                    }
                  />
                  <Route
                    path="/rules"
                    element={
                      <SidebarMenuRoute id="rules">
                        <ErrorBoundary
                          FallbackComponent={FeatureErrorFallback}
                          resetKeys={[location.pathname]}
                        >
                          <NarrowAlternate name="Rules" />
                        </ErrorBoundary>
                      </SidebarMenuRoute>
                    }
                  />
                  <Route
                    path="/bank-sync"
                    element={
                      <SidebarMenuRoute id="bank-sync">
                        <ErrorBoundary
                          FallbackComponent={FeatureErrorFallback}
                          resetKeys={[location.pathname]}
                        >
                          <NarrowAlternate name="BankSync" />
                        </ErrorBoundary>
                      </SidebarMenuRoute>
                    }
                  />
                  <Route path="/pending" element={<PendingPage />} />
                  <Route path="/expense-chart" element={<ExpenseChartPage />} />
                  <Route
                    path="/move-transactions"
                    element={<MoveTransactionsPage />}
                  />
                  <Route path="/diagnostics" element={<DiagnosticsPage />} />
                  <Route
                    path="/calculator"
                    element={<FinancialCalculatorPage />}
                  />
                  <Route
                    path="/monthly-balance"
                    element={<MonthlyBalancePage />}
                  />
                  <Route path="/settings" element={<Settings />}>
                    <Route index element={<SettingsIndex />} />
                    <Route path="general" element={<GeneralSettings />} />
                    <Route
                      path="google-drive"
                      element={<GoogleDriveBackupSettingsPage />}
                    />
                    <Route
                      path="categories"
                      element={<MobileCategoriesPage />}
                    />
                    <Route
                      path="schedules"
                      element={
                        <SidebarMenuRoute id="schedules" isInSettings>
                          <ErrorBoundary
                            FallbackComponent={FeatureErrorFallback}
                            resetKeys={[location.pathname]}
                          >
                            <NarrowAlternate name="Schedules" />
                          </ErrorBoundary>
                        </SidebarMenuRoute>
                      }
                    />
                    <Route
                      path="rules"
                      element={
                        <SidebarMenuRoute id="rules" isInSettings>
                          <ErrorBoundary
                            FallbackComponent={FeatureErrorFallback}
                            resetKeys={[location.pathname]}
                          >
                            <NarrowAlternate name="Rules" />
                          </ErrorBoundary>
                        </SidebarMenuRoute>
                      }
                    />
                    <Route
                      path="bank-sync"
                      element={
                        <SidebarMenuRoute id="bank-sync" isInSettings>
                          <ErrorBoundary
                            FallbackComponent={FeatureErrorFallback}
                            resetKeys={[location.pathname]}
                          >
                            <NarrowAlternate name="BankSync" />
                          </ErrorBoundary>
                        </SidebarMenuRoute>
                      }
                    />
                  </Route>

                  <Route
                    path="/enablebanking/auth_callback"
                    element={<EnableBankingCallback />}
                  />

                  <Route
                    path="/accounts"
                    element={
                      <ErrorBoundary
                        FallbackComponent={FeatureErrorFallback}
                        resetKeys={[location.pathname]}
                      >
                        <NarrowAlternate name="Accounts" />
                      </ErrorBoundary>
                    }
                  />

                  <Route
                    path="/accounts/:id"
                    element={
                      <ErrorBoundary
                        FallbackComponent={FeatureErrorFallback}
                        resetKeys={[location.pathname]}
                      >
                        <NarrowAlternate name="Account" />
                      </ErrorBoundary>
                    }
                  />

                  <Route path="/cards" element={<MobileCreditCardsPage />} />
                  <Route
                    path="/cards/:cardId/fixed-expenses"
                    element={<FixedCardExpensesPage />}
                  />
                  <Route
                    path="/cards/:cardId/invoice-cleanup"
                    element={<InvoiceCleanupPage />}
                  />

                  <Route
                    path="/transactions/:transactionId"
                    element={
                      <ErrorBoundary
                        FallbackComponent={FeatureErrorFallback}
                        resetKeys={[location.pathname]}
                      >
                        <TransactionEdit />
                      </ErrorBoundary>
                    }
                  />

                  <Route
                    path="/categories/:id"
                    element={
                      <ErrorBoundary
                        FallbackComponent={FeatureErrorFallback}
                        resetKeys={[location.pathname]}
                      >
                        <NarrowAlternate name="Category" />
                      </ErrorBoundary>
                    }
                  />
                  {multiuserEnabled && (
                    <Route
                      path="/user-directory"
                      element={
                        <ProtectedRoute
                          permission={Permissions.ADMINISTRATOR}
                          element={<UserDirectoryPage />}
                        />
                      }
                    />
                  )}
                  {multiuserEnabled && (
                    <Route
                      path="/user-access"
                      element={
                        <ProtectedRoute
                          permission={Permissions.ADMINISTRATOR}
                          validateOwner
                          element={<UserAccessPage />}
                        />
                      }
                    />
                  )}
                  {/* redirect all other traffic to the budget page */}
                  <Route path="/*" element={<StartPageRedirect />} />
                </Routes>
              </View>

              <Routes>
                <Route path="/home" element={<MobileNavTabs />} />
                <Route path="/budget" element={<MobileNavTabs />} />
                <Route path="/accounts" element={<MobileNavTabs />} />
                <Route path="/accounts/:id" element={<MobileNavTabs />} />
                <Route path="/cards" element={<MobileNavTabs />} />
                <Route
                  path="/cards/:cardId/fixed-expenses"
                  element={<MobileNavTabs />}
                />
                <Route
                  path="/cards/:cardId/invoice-cleanup"
                  element={<MobileNavTabs />}
                />
                <Route path="/pending" element={<MobileNavTabs />} />
                <Route path="/expense-chart" element={<MobileNavTabs />} />
                <Route path="/move-transactions" element={<MobileNavTabs />} />
                <Route path="/diagnostics" element={<MobileNavTabs />} />
                <Route path="/calculator" element={<MobileNavTabs />} />
                <Route path="/monthly-balance" element={<MobileNavTabs />} />
                <Route path="/settings/*" element={<MobileNavTabs />} />
                <Route path="/reports" element={<MobileNavTabs />} />
                <Route
                  path="/reports/:dashboardId"
                  element={<MobileNavTabs />}
                />
                <Route path="/schedules" element={<MobileNavTabs />} />
                <Route path="/fixed" element={<MobileNavTabs />} />
                <Route path="*" element={null} />
              </Routes>
            </MobilePageHeaderProvider>
          </ScrollProvider>
        </View>
      </View>
    </View>
  );
}
