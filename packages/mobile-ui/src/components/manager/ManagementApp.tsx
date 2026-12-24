import React, { useEffect } from 'react';
import { Trans } from 'react-i18next';
import { Navigate, Route, Routes } from 'react-router';

import { Text } from '@myfinances/components/text';
import { theme } from '@myfinances/components/theme';
import { tokens } from '@myfinances/components/tokens';
import { View } from '@myfinances/components/view';

import { setAppState } from '#app/appSlice';
import { ProtectedRoute } from '#auth/ProtectedRoute';
import { Permissions } from '#auth/types';
import {
  BackToFileListButton,
  UserDirectoryPage,
} from '#components/admin/UserDirectory/UserDirectoryPage';
import { AppBackground } from '#components/AppBackground';
import { LoggedInUser } from '#components/LoggedInUser';
import { Notifications } from '#components/Notifications';
import {
  useHasLoadedServerURL,
  useMultiuserEnabled,
  useServerURL,
  useServerVersion,
} from '#components/ServerContext';
import { useMetaThemeColor } from '#hooks/useMetaThemeColor';
import { useDispatch, useSelector } from '#redux';
import { loggedIn } from '#users/usersSlice';

import { BudgetFileSelection } from './BudgetFileSelection';
import { Bootstrap } from './subscribe/Bootstrap';
import { ChangePassword } from './subscribe/ChangePassword';
import { Error } from './subscribe/Error';
import { Login } from './subscribe/Login';
import { OpenIdCallback } from './subscribe/OpenIdCallback';
import { WelcomeScreen } from './WelcomeScreen';

function Version() {
  const version = useServerVersion();

  return (
    <Text
      style={{
        color: theme.pageTextSubdued,
        ':hover': { color: theme.pageText },
        margin: 15,
        marginLeft: 17,
        [`@media (min-width: ${tokens.breakpoint_small})`]: {
          position: 'absolute',
          bottom: 0,
          right: 0,
          marginLeft: 15,
          marginRight: 17,
          zIndex: 5001,
        },
      }}
    >
      <Trans>
        App: v{{ appVersion: window.MyFinances.MYFINANCES_VERSION }} | Server:{' '}
        {{ serverVersion: version }}
      </Trans>
    </Text>
  );
}

export function ManagementApp() {
  useMetaThemeColor(theme.mobileConfigServerViewTheme);

  const files = useSelector(state => state.budgetfiles.allFiles);
  const isLoading = useSelector(state => state.app.loadingText !== null);
  const userData = useSelector(state => state.user.data);
  const multiuserEnabled = useMultiuserEnabled();
  const serverURL = useServerURL();
  const hasLoadedServerURL = useHasLoadedServerURL();

  const managerHasInitialized = useSelector(
    state => state.app.managerHasInitialized,
  );

  const dispatch = useDispatch();

  // runs on mount only
  useEffect(() => {
    async function fetchData() {
      await dispatch(loggedIn());
      dispatch(setAppState({ managerHasInitialized: true }));
    }

    void fetchData();
  }, [dispatch]);

  return (
    <View style={{ height: '100%', color: theme.pageText }}>
      <AppBackground />
      <View
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          height: 40,
          WebkitAppRegion: 'drag',
        }}
      />
      <Notifications
        style={{ bottom: 'calc(40px + env(safe-area-inset-bottom))' }}
      />

      {managerHasInitialized && !isLoading && hasLoadedServerURL && (
        <View
          style={{
            alignItems: 'center',
            bottom: 0,
            justifyContent: 'center',
            left: 0,
            padding: 20,
            position: 'absolute',
            right: 0,
            top: 0,
          }}
        >
          {serverURL ? (
            userData && files ? (
              <>
                <Routes>
                  <Route
                    path="/config-server"
                    element={<Navigate to="/" replace />}
                  />

                  <Route path="/change-password" element={<ChangePassword />} />
                  {files.length > 0 ? (
                    <Route path="/" element={<BudgetFileSelection />} />
                  ) : (
                    <Route path="/" element={<WelcomeScreen />} />
                  )}

                  {multiuserEnabled && (
                    <Route
                      path="/user-directory"
                      element={
                        <ProtectedRoute
                          permission={Permissions.ADMINISTRATOR}
                          element={
                            <UserDirectoryPage
                              bottomContent={<BackToFileListButton />}
                            />
                          }
                        />
                      }
                    />
                  )}
                  {/* Redirect all other pages to this route */}
                  <Route path="/*" element={<Navigate to="/" />} />
                </Routes>

                <View
                  style={{
                    position: 'absolute',
                    top: 0,
                    right: 0,
                    padding: '6px 10px',
                    zIndex: 4000,
                  }}
                >
                  <Routes>
                    <Route path="/config-server" element={null} />
                    <Route
                      path="/*"
                      element={
                        <LoggedInUser
                          hideIfNoServer
                          style={{ padding: '4px 7px' }}
                        />
                      }
                    />
                  </Routes>
                </View>
              </>
            ) : (
              <Routes>
                <Route path="/login" element={<Login />} />
                <Route path="/openid-cb" element={<OpenIdCallback />} />
                <Route path="/error" element={<Error />} />
                <Route
                  path="/config-server"
                  element={<Navigate to="/" replace />}
                />
                <Route path="/bootstrap" element={<Bootstrap />} />
                {multiuserEnabled && (
                  <Route
                    path="/userdirectory"
                    element={
                      <ProtectedRoute
                        permission={Permissions.ADMINISTRATOR}
                        element={<UserDirectoryPage />}
                      />
                    }
                  />
                )}

                {/* Redirect all other pages to this route */}
                <Route
                  path="/*"
                  element={<Navigate to="/bootstrap" replace />}
                />
              </Routes>
            )
          ) : files ? (
            <Routes>
              <Route
                path="/config-server"
                element={<Navigate to="/" replace />}
              />
              <Route
                path="/"
                element={
                  files.length > 0 ? <BudgetFileSelection /> : <WelcomeScreen />
                }
              />
              <Route path="/*" element={<Navigate to="/" replace />} />
            </Routes>
          ) : (
            <Text style={{ color: theme.pageText }}>
              <Trans>Loading your finances...</Trans>
            </Text>
          )}
        </View>
      )}

      {serverURL && managerHasInitialized && !isLoading && <Version />}
    </View>
  );
}
