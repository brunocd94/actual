import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { NavLink, useLocation } from 'react-router';

import { Button } from '@actual-app/components/button';
import { useResponsive } from '@actual-app/components/hooks/useResponsive';
import {
  SvgAdd,
  SvgCog,
  SvgCreditCard,
  SvgPiggyBank,
  SvgReports,
  SvgWallet,
} from '@actual-app/components/icons/v1';
import { styles } from '@actual-app/components/styles';
import { theme } from '@actual-app/components/theme';
import { radius, spacing } from '@actual-app/components/tokens';
import { View } from '@actual-app/components/view';

import { useNavigate } from '#hooks/useNavigate';
import { setNotificationInset } from '#notifications/notificationsSlice';
import { useDispatch } from '#redux';

const NAV_BAR_HEIGHT = 68;
const ACTION_BUTTON_SIZE = 56;
const ACTION_GAP = 12;
const NOTIFICATION_GAP = 15;

export const MOBILE_NAV_HEIGHT =
  NAV_BAR_HEIGHT;
export const MOBILE_ACTION_INSET =
  NAV_BAR_HEIGHT + ACTION_BUTTON_SIZE + ACTION_GAP;

export function MobileNavTabs() {
  const { t } = useTranslation();
  const { isNarrowWidth } = useResponsive();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [isQuickActionsOpen, setIsQuickActionsOpen] = useState(false);

  useEffect(() => {
    setIsQuickActionsOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!isNarrowWidth) {
      return;
    }

    dispatch(
      setNotificationInset({
        inset: { bottom: MOBILE_ACTION_INSET + NOTIFICATION_GAP },
      }),
    );

    return () => {
      dispatch(setNotificationInset(null));
    };
  }, [dispatch, isNarrowWidth]);

  const navTabs = [
    { name: t('Home'), path: '/home', Icon: SvgWallet },
    { name: t('Accounts'), path: '/accounts', Icon: SvgPiggyBank },
    { name: t('Transactions'), path: '/accounts/all', Icon: SvgReports },
    { name: t('Credit Card'), path: '/cards', Icon: SvgCreditCard },
    { name: t('More'), path: '/settings', Icon: SvgCog },
  ];

  const quickActions = [
    {
      label: t('Income'),
      path: '/transactions/new?type=income',
    },
    {
      label: t('Transfer'),
      path: '/transactions/new?type=transfer',
    },
    {
      label: t('Expense'),
      path: '/transactions/new?type=expense',
    },
  ];

  return (
    <>
      <View
        role="navigation"
        aria-label={t('Main navigation')}
        style={{
          height: `calc(${NAV_BAR_HEIGHT}px + env(safe-area-inset-bottom))`,
          width: '100%',
          position: 'fixed',
          zIndex: 100,
          bottom: 0,
          flexDirection: 'row',
          alignItems: 'stretch',
          justifyContent: 'space-around',
          borderTop: `1px solid ${theme.menuBorder}`,
          backgroundColor: theme.mobileNavBackground,
          paddingBottom: 'env(safe-area-inset-bottom)',
          ...styles.shadow,
          ...(!isNarrowWidth && { display: 'none' }),
        }}
      >
        {navTabs.map(({ name, path, Icon }) => (
          <NavLink
            key={path}
            to={path}
            end={path === '/home' || path === '/accounts'}
            style={({ isActive }) => ({
              ...styles.noTapHighlight,
              minWidth: 0,
              flex: 1,
              alignItems: 'center',
              justifyContent: 'center',
              gap: 4,
              display: 'flex',
              flexDirection: 'column',
              color: isActive
                ? theme.mobileNavItemSelected
                : theme.mobileNavItem,
              fontSize: 12,
              textDecoration: 'none',
              textAlign: 'center',
              userSelect: 'none',
            })}
          >
            <Icon width={24} height={24} />
            {name}
          </NavLink>
        ))}
      </View>

      {isQuickActionsOpen && (
        <>
          <Button
            variant="bare"
            aria-label={t('Close transaction actions')}
            onPress={() => setIsQuickActionsOpen(false)}
            style={{
              position: 'fixed',
              inset: 0,
              zIndex: 101,
              width: '100%',
              height: '100%',
              backgroundColor: 'transparent',
            }}
          />
          <View
            role="group"
            aria-label={t('Create transaction')}
            style={{
              position: 'fixed',
              right: spacing.md,
              bottom: `calc(${MOBILE_ACTION_INSET}px + env(safe-area-inset-bottom))`,
              zIndex: 102,
              minWidth: 210,
              padding: spacing.xs,
              gap: spacing.xxs,
              borderRadius: radius.sheet,
              backgroundColor: theme.modalBackground,
              ...styles.shadowLarge,
              ...(!isNarrowWidth && { display: 'none' }),
            }}
          >
            {quickActions.map(action => (
              <Button
                key={action.path}
                variant="bare"
                onPress={() => {
                  setIsQuickActionsOpen(false);
                  void navigate(action.path);
                }}
                style={{
                  minHeight: styles.mobileMinHeight,
                  justifyContent: 'flex-start',
                  padding: `0 ${spacing.md}px`,
                }}
              >
                {action.label}
              </Button>
            ))}
          </View>
        </>
      )}

      <Button
        variant="primary"
        aria-label={t('Add transaction')}
        aria-expanded={isQuickActionsOpen}
        onPress={() => setIsQuickActionsOpen(!isQuickActionsOpen)}
        style={{
          position: 'fixed',
          right: spacing.md,
          bottom: `calc(${NAV_BAR_HEIGHT}px + ${spacing.sm}px + env(safe-area-inset-bottom))`,
          zIndex: 102,
          width: ACTION_BUTTON_SIZE,
          height: ACTION_BUTTON_SIZE,
          borderRadius: radius.pill,
          boxShadow: styles.shadowLarge.boxShadow,
          transform: isQuickActionsOpen ? 'rotate(45deg)' : undefined,
          ...(!isNarrowWidth && { display: 'none' }),
        }}
      >
        <SvgAdd width={24} height={24} />
      </Button>
    </>
  );
}
