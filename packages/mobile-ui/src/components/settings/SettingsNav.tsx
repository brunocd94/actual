import { useTranslation } from 'react-i18next';

import { useResponsive } from '@myfinances/components/hooks/useResponsive';
import {
  SvgCalendar,
  SvgCloud,
  SvgCog,
  SvgFolder,
  SvgNotifications,
  SvgSearch,
  SvgSwap,
} from '@myfinances/components/icons/v1';
import { theme } from '@myfinances/components/theme';
import { spacing } from '@myfinances/components/tokens';
import { View } from '@myfinances/components/view';

import {
  getDefaultSidebarMenuItems,
  getSidebarMenuItemPath,
  isSettingsSection,
  isSettingsSectionOnMobile,
} from '#components/sidebar/sidebarMenu';
import { useSidebarMenuItemDetails } from '#components/sidebar/useSidebarMenuItemDetails';
import { useSidebarMenu } from '#hooks/useSidebarMenu';

import { SettingsNavLink } from './SettingsNavLink';

export function SettingsNav() {
  const { t } = useTranslation();
  const { isNarrowWidth } = useResponsive();
  const { settingsItems, isItemAvailable } = useSidebarMenu();
  const itemDetails = useSidebarMenuItemDetails();

  const menuItems = isNarrowWidth
    ? getDefaultSidebarMenuItems().filter(
        item =>
          isSettingsSection(item.id) &&
          isSettingsSectionOnMobile(item.id) &&
          isItemAvailable(item.id) &&
          // The rules screen is hidden for now; its route still works.
          item.id !== 'rules',
      )
    : settingsItems;

  return (
    <View
      role="navigation"
      aria-label={t('Settings')}
      style={
        isNarrowWidth
          ? {
              flexShrink: 0,
              backgroundColor: theme.settingsCardBackground,
              border: `1px solid ${theme.settingsCardBorder}`,
              borderRadius: 6,
            }
          : { width: 180, flexShrink: 0, gap: spacing.xxs }
      }
    >
      <SettingsNavLink
        title={t('General')}
        Icon={SvgCog}
        to="/settings/general"
      />
      <SettingsNavLink
        title={t('Categories')}
        Icon={SvgFolder}
        to="/settings/categories"
      />
      <SettingsNavLink
        title={t('Cloud backup')}
        Icon={SvgCloud}
        to="/settings/google-drive"
      />
      <SettingsNavLink
        title={t('Notificações')}
        Icon={SvgNotifications}
        to="/settings/notifications"
      />
      <SettingsNavLink
        title={t('Lançamentos fixos')}
        Icon={SvgCalendar}
        to="/fixed"
      />
      <SettingsNavLink
        title={t('Mover transações')}
        Icon={SvgSwap}
        to="/move-transactions"
      />
      <SettingsNavLink
        title={t('Inconsistências')}
        Icon={SvgSearch}
        to="/diagnostics"
      />
      {menuItems.map(item => (
        <SettingsNavLink
          key={item.id}
          title={itemDetails[item.id].title}
          Icon={itemDetails[item.id].Icon}
          to={getSidebarMenuItemPath(item.id, false)}
        />
      ))}
    </View>
  );
}
