import type { ComponentType, SVGProps } from 'react';
import { useTranslation } from 'react-i18next';

import {
  SvgLibrary,
  SvgReports,
  SvgTuning,
  SvgWallet,
} from '@actual-app/components/icons/v1';
import { SvgCalendar3 } from '@actual-app/components/icons/v2';

import type { SidebarMenuItemId } from './sidebarMenu';

type SidebarMenuItemDetails = {
  title: string;
  Icon:
    | ComponentType<SVGProps<SVGElement>>
    | ComponentType<SVGProps<SVGSVGElement>>;
};

export function useSidebarMenuItemDetails(): Record<
  SidebarMenuItemId,
  SidebarMenuItemDetails
> {
  const { t } = useTranslation();

  return {
    budget: { title: t('Home'), Icon: SvgWallet },
    reports: { title: t('Reports'), Icon: SvgReports },
    schedules: { title: t('Schedules'), Icon: SvgCalendar3 },
    rules: { title: t('Rules'), Icon: SvgTuning },
    'bank-sync': { title: t('Bank Sync'), Icon: SvgLibrary },
  };
}
