import { useEffect, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { NavLink, useLocation } from 'react-router';

import { Button } from '@myfinances/components/button';
import { useResponsive } from '@myfinances/components/hooks/useResponsive';
import { styles } from '@myfinances/components/styles';
import { Text } from '@myfinances/components/text';
import { theme } from '@myfinances/components/theme';
import { View } from '@myfinances/components/view';

import { useHideOnScroll } from '#hooks/useHideOnScroll';
import { useNavigate } from '#hooks/useNavigate';
import { setNotificationInset } from '#notifications/notificationsSlice';
import { useDispatch } from '#redux';

import {
  AppAddIcon,
  AppBulletListIcon,
  AppCreditCardIcon,
  AppFlagIcon,
  AppHomeIcon,
  AppSyncVariantIcon,
  AppTrendingDownIcon,
  AppTrendingUpIcon,
  AppWalletIcon,
} from './AppIcons';

// Bottom navigation and floating transaction action keep labels visible.
const NAV_BAR_HEIGHT = 56;
const ACTION_BUTTON_SIZE = 56;
const ACTION_MARGIN = 16;
// How far above the navigation bar the floating button rests.
const ACTION_GAP = 8;
// The button only moves after being held still this long.
const HOLD_TO_MOVE_MS = 2000;
// A finger resting on the screen still drifts a few pixels.
const HOLD_TOLERANCE = 8;
const NOTIFICATION_GAP = 15;

export const MOBILE_NAV_HEIGHT = NAV_BAR_HEIGHT;
export const MOBILE_ACTION_INSET =
  NAV_BAR_HEIGHT + ACTION_BUTTON_SIZE + ACTION_MARGIN;

// Bottom padding that clears the bar, which grows by the Android system
// navigation area.
export function mobileNavClearance(extra = 0) {
  return `calc(${NAV_BAR_HEIGHT + extra}px + env(safe-area-inset-bottom))`;
}

export function MobileNavTabs() {
  const { t } = useTranslation();
  const { isNarrowWidth } = useResponsive();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  // These screens don't add entries, and the button would cover their content.
  const isFabHidden =
    /^\/(settings|move-transactions|diagnostics|monthly-balance)(\/|$)/.test(
      pathname,
    );
  const [isQuickActionsOpen, setIsQuickActionsOpen] = useState(false);
  const isScrolledAway = useHideOnScroll(pathname);
  const [fabPosition, setFabPosition] = useState<{
    left: number;
    top: number;
  } | null>(() => {
    try {
      const saved = window.localStorage.getItem(
        'myfinances-mobile-fab-position',
      );
      if (!saved) {
        return null;
      }
      const position = JSON.parse(saved) as { left?: number; top?: number };
      if (
        typeof position.left !== 'number' ||
        typeof position.top !== 'number'
      ) {
        return null;
      }
      return { left: position.left, top: position.top };
    } catch {
      return null;
    }
  });
  const navRef = useRef<HTMLDivElement>(null);
  const [navHeight, setNavHeight] = useState(NAV_BAR_HEIGHT);
  const dragOffset = useRef({ x: 0, y: 0 });
  const dragStartPointer = useRef({ x: 0, y: 0 });
  const isPressing = useRef(false);
  const holdTimer = useRef<number>(undefined);
  const [isMovingFab, setIsMovingFab] = useState(false);
  const canMoveFab = useRef(false);
  const suppressFabPress = useRef(false);
  useEffect(() => {
    setNavHeight(navRef.current?.offsetHeight || NAV_BAR_HEIGHT);
  }, [isNarrowWidth]);

  useEffect(() => () => window.clearTimeout(holdTimer.current), []);

  useEffect(() => {
    setIsQuickActionsOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!fabPosition) {
      return;
    }
    window.localStorage.setItem(
      'myfinances-mobile-fab-position',
      JSON.stringify(fabPosition),
    );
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
    { name: t('Principal'), path: '/home', Icon: AppHomeIcon },
    {
      name: t('Transações'),
      path: '/accounts/all',
      Icon: AppBulletListIcon,
    },
    { name: t('Contas'), path: '/accounts', Icon: AppWalletIcon },
    { name: t('Cartões'), path: '/cards', Icon: AppCreditCardIcon },
    { name: t('Planejamento'), path: '/budget', Icon: AppFlagIcon },
  ];

  // The router only knows the link's own address: the home screen lives under
  // /reports, and a single account is still part of Accounts.
  const sectionPath = pathname.startsWith('/reports')
    ? '/home'
    : /^\/accounts\/(?!all(\/|$))/.test(pathname)
      ? '/accounts'
      : null;

  const quickActions = [
    {
      label: t('Transferência'),
      path: '/transactions/new?type=transfer',
      color: theme.accent,
      Icon: AppSyncVariantIcon,
    },
    {
      label: t('Receita'),
      path: '/transactions/new?type=income',
      color: theme.numberPositive,
      Icon: AppTrendingUpIcon,
    },
    {
      label: t('Despesa'),
      path: '/transactions/new?type=expense',
      color: theme.numberNegative,
      Icon: AppTrendingDownIcon,
    },
  ];

  const fabLeft =
    fabPosition?.left ??
    (typeof window === 'undefined'
      ? ACTION_MARGIN
      : window.innerWidth - ACTION_MARGIN - ACTION_BUTTON_SIZE);
  // Also applied to a saved position, so the button never covers the bar.
  const lowestFabTop =
    typeof window === 'undefined'
      ? ACTION_MARGIN
      : window.innerHeight - navHeight - ACTION_GAP - ACTION_BUTTON_SIZE;
  const fabTop = Math.min(fabPosition?.top ?? lowestFabTop, lowestFabTop);
  const quickMenuLeft = fabLeft + ACTION_BUTTON_SIZE / 2 - 40;
  const quickMenuTop = Math.max(64, fabTop - quickActions.length * 76);

  const handleFabPointerDown = (
    event: ReactPointerEvent<HTMLButtonElement>,
  ) => {
    isPressing.current = true;
    canMoveFab.current = false;
    suppressFabPress.current = false;
    dragStartPointer.current = {
      x: event.clientX,
      y: event.clientY,
    };
    dragOffset.current = {
      x: event.clientX - fabLeft,
      y: event.clientY - fabTop,
    };
    if (typeof event.currentTarget.setPointerCapture === 'function') {
      event.currentTarget.setPointerCapture(event.pointerId);
    }
    window.clearTimeout(holdTimer.current);
    holdTimer.current = window.setTimeout(() => {
      canMoveFab.current = true;
      suppressFabPress.current = true;
      setIsQuickActionsOpen(false);
      setIsMovingFab(true);
    }, HOLD_TO_MOVE_MS);
  };

  const handleFabPointerMove = (
    event: ReactPointerEvent<HTMLButtonElement>,
  ) => {
    if (!isPressing.current) {
      return;
    }

    if (!canMoveFab.current) {
      // Sliding off before the hold ends is neither a tap nor a move.
      if (
        Math.abs(event.clientX - dragStartPointer.current.x) > HOLD_TOLERANCE ||
        Math.abs(event.clientY - dragStartPointer.current.y) > HOLD_TOLERANCE
      ) {
        window.clearTimeout(holdTimer.current);
        suppressFabPress.current = true;
      }
      return;
    }

    const left = Math.min(
      window.innerWidth - ACTION_BUTTON_SIZE - ACTION_MARGIN,
      Math.max(ACTION_MARGIN, event.clientX - dragOffset.current.x),
    );
    const top = Math.min(
      lowestFabTop,
      Math.max(ACTION_MARGIN, event.clientY - dragOffset.current.y),
    );
    setFabPosition({ left, top });
  };

  const handleFabPointerUp = (event: ReactPointerEvent<HTMLButtonElement>) => {
    if (!isPressing.current) {
      return;
    }
    isPressing.current = false;
    canMoveFab.current = false;
    window.clearTimeout(holdTimer.current);
    setIsMovingFab(false);
    if (typeof event.currentTarget.releasePointerCapture === 'function') {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    // The press event of this same touch can still arrive after this one.
    window.setTimeout(() => {
      suppressFabPress.current = false;
    }, 100);
  };

  return (
    <>
      <View
        ref={navRef}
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
              gap: 2,
              display: 'flex',
              flexDirection: 'column',
              color:
                isActive || path === sectionPath
                  ? theme.mobileNavItemSelected
                  : theme.mobileNavItem,
              fontFamily: 'inherit',
              fontSize: 12,
              textDecoration: 'none',
              textAlign: 'center',
              userSelect: 'none',
            })}
          >
            {({ isActive: isLinkActive }) => {
              const isActive = isLinkActive || path === sectionPath;
              return (
                <>
                  {/* A soft pill marks the current page. */}
                  <View
                    style={{
                      padding: '3px 14px',
                      borderRadius: 14,
                      backgroundColor: isActive
                        ? `color-mix(in srgb, ${theme.mobileNavItemSelected} 20%, transparent)`
                        : 'transparent',
                    }}
                  >
                    <Icon size={22} />
                  </View>
                  <Text style={{ fontWeight: isActive ? 700 : 400 }}>
                    {name}
                  </Text>
                </>
              );
            }}
          </NavLink>
        ))}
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
              // Keep the menu backdrop dark and fully opaque.
              // oxlint-disable-next-line myfinances/no-color-literals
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
                      // oxlint-disable-next-line myfinances/no-color-literals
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
        onPointerDown={handleFabPointerDown}
        onPointerMove={handleFabPointerMove}
        onPointerUp={handleFabPointerUp}
        onPointerCancel={handleFabPointerUp}
        onPress={() => {
          if (suppressFabPress.current) {
            return;
          }
          setIsQuickActionsOpen(!isQuickActionsOpen);
        }}
        style={{
          position: 'fixed',
          left: fabLeft,
          top: fabTop,
          zIndex: 103,
          width: ACTION_BUTTON_SIZE,
          height: ACTION_BUTTON_SIZE,
          padding: 0,
          borderRadius: '50%',
          border: 'none',
          touchAction: 'none',
          // Holding must not select text or open the system menu.
          userSelect: 'none',
          WebkitTouchCallout: 'none',
          backgroundColor: theme.accent,
          color: theme.buttonPrimaryText,
          boxShadow: styles.shadowLarge.boxShadow,
          // Grows once it can be moved.
          transform: isMovingFab
            ? 'scale(1.2)'
            : isQuickActionsOpen
              ? 'rotate(45deg)'
              : undefined,
          // Out of the way of the values while the list scrolls down.
          ...(isScrolledAway &&
            !isQuickActionsOpen && { opacity: 0, pointerEvents: 'none' }),
          transition: 'opacity 0.2s',
          ...((!isNarrowWidth || isFabHidden) && { display: 'none' }),
        }}
      >
        <AppAddIcon size={24} />
      </Button>
    </>
  );
}
