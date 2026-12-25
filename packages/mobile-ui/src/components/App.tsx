import React, { useEffect, useEffectEvent, useRef, useState } from 'react';
import { DndProvider } from 'react-dnd';
import { HTML5Backend } from 'react-dnd-html5-backend';
import { ErrorBoundary, useErrorBoundary } from 'react-error-boundary';
import type { FallbackProps } from 'react-error-boundary';
import { useTranslation } from 'react-i18next';
import { BrowserRouter } from 'react-router';

import { styles } from '@myfinances/components/styles';
import { View } from '@myfinances/components/view';
import {
  init as initConnection,
  send,
} from '@myfinances/core/platform/client/connection';
import * as Platform from '@myfinances/core/shared/platform';
import { useQueryClient } from '@tanstack/react-query';

import { setAppState, sync } from '#app/appSlice';
import { closeBudget, loadBudget } from '#budgetfiles/budgetfilesSlice';
import { handleGlobalEvents } from '#global-events';
import { useIsTestEnv } from '#hooks/useIsTestEnv';
import { useMetadataPref } from '#hooks/useMetadataPref';
import { useMobileAppUrlOpen } from '#hooks/useMobileAppUrlOpen';
import { useOnVisible } from '#hooks/useOnVisible';
import { SpreadsheetProvider } from '#hooks/useSpreadsheet';
import { setI18NextLanguage } from '#i18n';
import {
  addNotification,
  removeNotification,
} from '#notifications/notificationsSlice';
import { loadGlobalPrefs } from '#prefs/prefsSlice';
import { useDispatch, useSelector, useStore } from '#redux';
import {
  CustomThemeStyle,
  hasHiddenScrollbars,
  ThemeStyle,
  useTheme,
} from '#style';
import { signOut } from '#users/usersSlice';
import {
  isBackupDue,
  readBackupScheduleState,
  recordBackupAttempt,
  writeBackupScheduleState,
} from '#util/backupSchedule';
import {
  backupBudgetToGoogleDrive,
  getGoogleAccount,
} from '#util/googleDriveBackup';
import { getGoogleDriveBackupErrorNotification } from '#util/googleDriveBackupNotification';
import { ExposeNavigate } from '#util/router-tools';

import { AppBackground } from './AppBackground';
import { BudgetMonthCountProvider } from './budget/BudgetMonthCountContext';
import { AriaRouterProvider } from './common/AriaRouterProvider';
import { DevelopmentTopBar } from './DevelopmentTopBar';
import { FatalError } from './FatalError';
import { FinancesApp } from './FinancesApp';
import { ManagementApp } from './manager/ManagementApp';
import { Modals } from './Modals';
import { SidebarProvider } from './sidebar/SidebarProvider';

function AppInner() {
  const backupCheckMs = 60 * 1000;
  const [budgetId] = useMetadataPref('id');
  const [budgetName] = useMetadataPref('budgetName');
  const [isDemo] = useMetadataPref('isDemo');
  useMobileAppUrlOpen();
  const [cloudFileId] = useMetadataPref('cloudFileId');
  const { t } = useTranslation();
  const { showBoundary: showErrorBoundary } = useErrorBoundary();
  const dispatch = useDispatch();
  const userData = useSelector(state => state.user.data);
  const googleBackupInProgress = useRef(false);
  const [isAppInitialized, setIsAppInitialized] = useState(false);

  const backupCurrentBudget = async () => {
    if (
      !Platform.isNativeMobileApp ||
      !Platform.isAndroid ||
      !budgetId ||
      isDemo ||
      !getGoogleAccount() ||
      googleBackupInProgress.current
    ) {
      return;
    }

    const account = getGoogleAccount();
    const scheduleKey = `myfinances-google-backup:schedule:${account?.id}`;
    const state = readBackupScheduleState(scheduleKey);
    if (!isBackupDue(state, Date.now())) {
      return;
    }
    const record = (isSuccess: boolean) =>
      writeBackupScheduleState(
        scheduleKey,
        recordBackupAttempt(state, Date.now(), isSuccess),
      );

    googleBackupInProgress.current = true;
    try {
      await backupBudgetToGoogleDrive(budgetId, budgetName || 'Budget');
      record(true);
      dispatch(removeNotification({ id: 'google-drive-backup-error' }));
    } catch (error) {
      record(false);
      console.error('Automatic Google Drive backup failed:', error);
      dispatch(
        addNotification({
          notification: getGoogleDriveBackupErrorNotification(error),
        }),
      );
    } finally {
      googleBackupInProgress.current = false;
    }
  };
  const triggerInitialBackup = useEffectEvent(() => {
    void backupCurrentBudget();
  });

  useEffect(() => {
    if (isAppInitialized && budgetId) {
      triggerInitialBackup();
    }
  }, [budgetId, isAppInitialized]);

  useEffect(() => {
    if (
      !Platform.isNativeMobileApp ||
      !Platform.isAndroid ||
      !isAppInitialized ||
      !budgetId ||
      isDemo
    ) {
      return;
    }

    // Checked often: Android pauses timers while the app is in the background.
    const interval = window.setInterval(
      () => void backupCurrentBudget(),
      backupCheckMs,
    );
    return () => window.clearInterval(interval);
    // Restart the timer only when the budget changes; the React Compiler
    // memoizes backupCurrentBudget
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [budgetId, isAppInitialized, isDemo]);

  useOnVisible(backupCurrentBudget, {
    isEnabled:
      Platform.isNativeMobileApp &&
      Platform.isAndroid &&
      isAppInitialized &&
      !isDemo,
  });

  useOnVisible(
    async () => {
      console.debug('triggering sync because of visibility change');
      await dispatch(sync());
    },
    { isEnabled: isAppInitialized },
  );

  useEffect(() => {
    setI18NextLanguage(null);
  }, []);

  const isInitialized = useRef(false);
  useEffect(() => {
    if (isInitialized.current) {
      return;
    }
    isInitialized.current = true;

    const maybeUpdate = async <T,>(cb?: () => T): Promise<T | void> => {
      if (global.MyFinances.isUpdateReadyForDownload()) {
        dispatch(
          setAppState({
            loadingText: t('Downloading and applying update...'),
          }),
        );
        await global.MyFinances.applyAppUpdate();
      }
      return cb?.();
    };

    async function init() {
      await maybeUpdate();
      await initConnection();

      // Load any global prefs
      dispatch(
        setAppState({
          loadingText: t('Loading global preferences...'),
        }),
      );
      await dispatch(loadGlobalPrefs());

      // Open the last opened budget, if any
      dispatch(
        setAppState({
          loadingText: t('Opening last budget...'),
        }),
      );
      const budgetId = await send('get-last-opened-backup');
      if (budgetId) {
        await dispatch(loadBudget({ id: budgetId }));

        // Check to see if this file has been remotely deleted (but
        // don't block on this in case they are offline or something)
        dispatch(
          setAppState({
            loadingText: t('Retrieving remote files...'),
          }),
        );

        const files = await send('get-remote-files');
        if (files) {
          const remoteFile = files.find(f => f.fileId === cloudFileId);
          if (remoteFile && remoteFile.deleted) {
            void dispatch(closeBudget());
          }
        }

        await maybeUpdate();
      }
    }

    async function initAll() {
      await init();
      dispatch(setAppState({ loadingText: null }));
      setIsAppInitialized(true);
    }

    initAll().catch(showErrorBoundary);
  }, [cloudFileId, dispatch, showErrorBoundary, t]);

  useEffect(() => {
    if (userData?.tokenExpired) {
      dispatch(
        addNotification({
          notification: {
            type: 'error',
            id: 'login-expired',
            title: t('Login expired'),
            sticky: true,
            message: t('Login expired, please log in again.'),
            button: {
              title: t('Go to login'),
              action: () => {
                void dispatch(signOut());
              },
            },
          },
        }),
      );
    }
  }, [dispatch, t, userData?.tokenExpired]);

  return budgetId ? <FinancesApp /> : <ManagementApp />;
}

function ErrorFallback({ error }: FallbackProps) {
  const dispatch = useDispatch();

  // If startup failed mid-way, a loading message is still set. That hides
  // every modal (see modalsSlice), including the FatalError one, so clear it.
  useEffect(() => {
    dispatch(setAppState({ loadingText: null }));
  }, [dispatch]);

  return (
    <>
      <AppBackground />
      <FatalError error={error} />
    </>
  );
}

export function App() {
  const store = useStore();
  const isTestEnv = useIsTestEnv();
  const queryClient = useQueryClient();

  useEffect(() => handleGlobalEvents(store, queryClient), [store, queryClient]);

  const [hiddenScrollbars, setHiddenScrollbars] = useState(
    hasHiddenScrollbars(),
  );

  useEffect(() => {
    function checkScrollbars() {
      if (hiddenScrollbars !== hasHiddenScrollbars()) {
        setHiddenScrollbars(hasHiddenScrollbars());
      }
    }

    window.addEventListener('focus', checkScrollbars);
    return () => window.removeEventListener('focus', checkScrollbars);
  }, [hiddenScrollbars]);

  const [theme] = useTheme();

  return (
    <BrowserRouter>
      <ExposeNavigate />
      <AriaRouterProvider>
        <SpreadsheetProvider>
          <SidebarProvider>
            <BudgetMonthCountProvider>
              <DndProvider backend={HTML5Backend}>
                <View
                  data-theme={theme}
                  data-theme-mode={theme}
                  style={{
                    height: '100%',
                    display: 'flex',
                    flexDirection: 'column',
                  }}
                >
                  <View
                    key={hiddenScrollbars ? 'hidden-scrollbars' : 'scrollbars'}
                    style={{
                      flexGrow: 1,
                      overflow: 'hidden',
                      ...styles.lightScrollbar,
                    }}
                  >
                    <ErrorBoundary FallbackComponent={ErrorFallback}>
                      {import.meta.env.REACT_APP_REVIEW_ID && !isTestEnv && (
                        <DevelopmentTopBar />
                      )}
                      <AppInner />
                    </ErrorBoundary>
                    <ThemeStyle />
                    <CustomThemeStyle />
                    <ErrorBoundary FallbackComponent={FatalError}>
                      <Modals />
                    </ErrorBoundary>
                  </View>
                </View>
              </DndProvider>
            </BudgetMonthCountProvider>
          </SidebarProvider>
        </SpreadsheetProvider>
      </AriaRouterProvider>
    </BrowserRouter>
  );
}
