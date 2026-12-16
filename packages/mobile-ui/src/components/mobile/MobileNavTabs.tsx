import { useEffect, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { NavLink, useLocation } from 'react-router';

import { Button } from '@actual-app/components/button';
import { useResponsive } from '@actual-app/components/hooks/useResponsive';
import { styles } from '@actual-app/components/styles';
import { Text } from '@actual-app/components/text';
import { theme } from '@actual-app/components/theme';
import { View } from '@actual-app/components/view';

import { useNavigate } from '#hooks/useNavigate';
import { setNotificationInset } from '#notifications/notificationsSlice';
import { useDispatch } from '#redux';

import {
  MobillsAddIcon,
  MobillsBulletListIcon,
  MobillsCreditCardIcon,
  MobillsFlagIcon,
  MobillsHomeIcon,
  MobillsSyncVariantIcon,
  MobillsTrendingDownIcon,
  MobillsTrendingUpIcon,
  MobillsWalletIcon,
} from './MobillsIcons';

// BottomNavigationView do Mobills: 56dp, rÃ³tulos sempre visÃ­veis, FAB de 56dp
// FAB flutuante no canto inferior direito.
const NAV_BAR_HEIGHT = 56;
const ACTION_BUTTON_SIZE = 56;
const ACTION_MARGIN = 16;
const NOTIFICATION_GAP = 15;
const FAB_POSITION_STORAGE_KEY = 'mobills.fab-position';

export const MOBILE_NAV_HEIGHT = NAV_BAR_HEIGHT;
export const MOBILE_ACTION_INSET =
  NAV_BAR_HEIGHT + ACTION_BUTTON_SIZE + ACTION_MARGIN;

export function MobileNavTabs() {
  const { t } = useTranslation();
  const { isNarrowWidth } = useResponsive();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [isQuickActionsOpen, setIsQuickActionsOpen] = useState(false);
  const suppressFabClick = useRef(false);
  const dragState = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    originLeft: number;
    originTop: number;
    moved: boolean;
  } | null>(null);
  const [fabPosition, setFabPosition] = useState<{
    left: number;
    top: number;
  } | null>(() => {
    if (typeof window === 'undefined') {
      return null;
    }

    try {
      const saved = window.localStorage.getItem(FAB_POSITION_STORAGE_KEY);
      return saved
        ? (JSON.parse(saved) as { left: number; top: number })
        : null;
    } catch {
      return null;
    }
  });

  useEffect(() => {
    setIsQuickActionsOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!fabPosition) {
      return;
    }

    const clampSavedPosition = () => {
      const maxLeft = Math.max(8, window.innerWidth - ACTION_BUTTON_SIZE - 8);
      const maxTop = Math.max(
        8,
        window.innerHeight -
          NAV_BAR_HEIGHT -
          ACTION_MARGIN -
          ACTION_BUTTON_SIZE,
      );

      setFabPosition({
        left: Math.min(Math.max(fabPosition.left, 8), maxLeft),
        top: Math.min(Math.max(fabPosition.top, 8), maxTop),
      });
    };

    window.addEventListener('resize', clampSavedPosition);
    return () => window.removeEventListener('resize', clampSavedPosition);
  }, [fabPosition]);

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
    { name: t('Principal'), path: '/home', Icon: MobillsHomeIcon },
    {
      name: t('Transações'),
      path: '/accounts/all',
      Icon: MobillsBulletListIcon,
    },
    { name: t('Contas'), path: '/accounts', Icon: MobillsWalletIcon },
    { name: t('Cartões'), path: '/cards', Icon: MobillsCreditCardIcon },
    { name: t('Planejamento'), path: '/budget', Icon: MobillsFlagIcon },
  ];

  const quickActions = [
    {
      label: t('Transferência'),
      path: '/transactions/new?type=transfer',
      color: theme.accent,
      Icon: MobillsSyncVariantIcon,
    },
    {
      label: t('Receita'),
      path: '/transactions/new?type=income',
      color: theme.numberPositive,
      Icon: MobillsTrendingUpIcon,
    },
    {
      label: t('Despesa cartão'),
      path: '/transactions/new?type=card',
      color: theme.mobileAccountText,
      Icon: MobillsCreditCardIcon,
    },
    {
      label: t('Despesa'),
      path: '/transactions/new?type=expense',
      color: theme.numberNegative,
      Icon: MobillsTrendingDownIcon,
    },
  ];

  const fabLeft =
    fabPosition?.left ??
    (typeof window === 'undefined'
      ? 16
      : window.innerWidth - ACTION_MARGIN - ACTION_BUTTON_SIZE);
  const fabTop =
    fabPosition?.top ??
    (typeof window === 'undefined'
      ? 16
      : window.innerHeight -
        NAV_BAR_HEIGHT -
        ACTION_MARGIN -
        ACTION_BUTTON_SIZE);
  const quickMenuLeft = fabLeft + ACTION_BUTTON_SIZE / 2 - 40;
  const quickMenuTop = Math.max(64, fabTop - quickActions.length * 76);

  const handleFabPointerDown = (
    event: ReactPointerEvent<HTMLButtonElement>,
  ) => {
    if (!isNarrowWidth) {
      return;
    }

    const rect = event.currentTarget.getBoundingClientRect();
    dragState.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      originLeft: rect.left,
      originTop: rect.top,
      moved: false,
    };
    suppressFabClick.current = false;
    if (typeof event.currentTarget.setPointerCapture === 'function') {
      event.currentTarget.setPointerCapture(event.pointerId);
    }
  };

  const handleFabPointerMove = (
    event: ReactPointerEvent<HTMLButtonElement>,
  ) => {
    const drag = dragState.current;
    if (!drag || drag.pointerId !== event.pointerId) {
      return;
    }

    const deltaX = event.clientX - drag.startX;
    const deltaY = event.clientY - drag.startY;
    if (Math.abs(deltaX) > 4 || Math.abs(deltaY) > 4) {
      drag.moved = true;
    }
    if (!drag.moved) {
      return;
    }

    suppressFabClick.current = true;
    const maxLeft = Math.max(8, window.innerWidth - ACTION_BUTTON_SIZE - 8);
    const maxTop = Math.max(
      8,
      window.innerHeight - NAV_BAR_HEIGHT - ACTION_MARGIN - ACTION_BUTTON_SIZE,
    );
    setFabPosition({
      left: Math.min(Math.max(drag.originLeft + deltaX, 8), maxLeft),
      top: Math.min(Math.max(drag.originTop + deltaY, 8), maxTop),
    });
  };

  const finishFabDrag = (event: ReactPointerEvent<HTMLButtonElement>) => {
    const drag = dragState.current;
    if (!drag || drag.pointerId !== event.pointerId) {
      return;
    }

    if (
      typeof event.currentTarget.hasPointerCapture === 'function' &&
      event.currentTarget.hasPointerCapture(event.pointerId) &&
      typeof event.currentTarget.releasePointerCapture === 'function'
    ) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    dragState.current = null;

    if (drag.moved) {
      setFabPosition(current => {
        if (!current) {
          return current;
        }
        window.localStorage.setItem(
          FAB_POSITION_STORAGE_KEY,
          JSON.stringify(current),
        );
        return current;
      });
      window.setTimeout(() => {
        suppressFabClick.current = false;
      }, 50);
    }
  };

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
          backgroundColor: theme.mobileNavBackground,
          paddingBottom: 'env(safe-area-inset-bottom)',
          boxShadow: styles.shadowLarge.boxShadow,
          ...(!isNarrowWidth && { display: 'none' }),
        }}
      >
        {navTabs.map(({ name, path, Icon, isAction }) =>
          isAction ? (
            <View key="action-slot" style={{ flex: 1, minWidth: 0 }} />
          ) : (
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
                gap: 2,
                display: 'flex',
                flexDirection: 'column',
                color: isActive
                  ? theme.mobileNavItemSelected
                  : theme.mobileNavItem,
                fontFamily: 'inherit',
                fontSize: 12,
                textDecoration: 'none',
                textAlign: 'center',
                userSelect: 'none',
              })}
            >
              <Icon size={24} />
              {name}
            </NavLink>
          ),
        )}
      </View>

      {isQuickActionsOpen && isNarrowWidth && (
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
              borderRadius: 0,
              // Fundo escurecido do Mobills (bgFabMenu: #cc000000).
              // oxlint-disable-next-line actual/no-color-literals
              backgroundColor: 'rgba(0, 0, 0, 0.8)',
            }}
          />
          <View
            role="group"
            aria-label={t('Create transaction')}
            style={{
              position: 'fixed',
              left: quickMenuLeft,
              top: quickMenuTop,
              width: 0,
              height: 0,
              zIndex: 102,
            }}
          >
            {quickActions.map(({ label, path, color, Icon }, index) => {
              return (
                <Button
                  key={path}
                  variant="bare"
                  aria-label={label}
                  onPress={() => {
                    setIsQuickActionsOpen(false);
                    void navigate(path);
                  }}
                  style={{
                    position: 'absolute',
                    left: 0,
                    top: index * 76,
                    width: 80,
                    height: ACTION_BUTTON_SIZE,
                    flexDirection: 'column',
                    alignItems: 'center',
                    padding: 0,
                    borderRadius: 0,
                    backgroundColor: 'transparent',
                  }}
                >
                  <View
                    style={{
                      width: ACTION_BUTTON_SIZE,
                      height: ACTION_BUTTON_SIZE,
                      borderRadius: '50%',
                      alignItems: 'center',
                      justifyContent: 'center',
                      color,
                      backgroundColor: theme.cardBackground,
                      boxShadow: styles.shadowLarge.boxShadow,
                    }}
                  >
                    <Icon size={24} />
                  </View>
                  <Text
                    style={{
                      position: 'absolute',
                      top: ACTION_BUTTON_SIZE + 8,
                      width: 60,
                      // Legenda branca sobre o fundo escurecido.
                      // oxlint-disable-next-line actual/no-color-literals
                      color: '#ffffff',
                      fontSize: 12,
                      textAlign: 'center',
                    }}
                  >
                    {label}
                  </Text>
                </Button>
              );
            })}
          </View>
        </>
      )}

      <Button
        variant="primary"
        aria-label={t('Add transaction')}
        aria-expanded={isQuickActionsOpen}
        onPress={() => {
          if (suppressFabClick.current) {
            return;
          }
          setIsQuickActionsOpen(!isQuickActionsOpen);
        }}
        onPointerDown={handleFabPointerDown}
        onPointerMove={handleFabPointerMove}
        onPointerUp={finishFabDrag}
        onPointerCancel={finishFabDrag}
        style={{
          position: 'fixed',
          ...(fabPosition
            ? { left: fabPosition.left, top: fabPosition.top }
            : {
                right: ACTION_MARGIN,
                bottom: `calc(${NAV_BAR_HEIGHT + ACTION_MARGIN}px + env(safe-area-inset-bottom))`,
              }),
          zIndex: 103,
          width: ACTION_BUTTON_SIZE,
          height: ACTION_BUTTON_SIZE,
          padding: 0,
          borderRadius: '50%',
          border: 'none',
          touchAction: 'none',
          cursor: 'grab',
          backgroundColor: theme.accent,
          color: theme.buttonPrimaryText,
          boxShadow: styles.shadowLarge.boxShadow,
          transform: isQuickActionsOpen ? 'rotate(45deg)' : undefined,
          ...(!isNarrowWidth && { display: 'none' }),
        }}
      >
        <MobillsAddIcon size={24} />
      </Button>
    </>
  );
}
