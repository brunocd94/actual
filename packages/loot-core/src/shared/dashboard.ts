import type { NewDashboardWidgetEntity } from '#types/models';

import * as monthUtils from './months';

const currentMonth = monthUtils.currentMonth();

export const DEFAULT_DASHBOARD_STATE: NewDashboardWidgetEntity[] = [
  {
    type: 'cash-flow-card',
    width: 6,
    height: 2,
    x: 0,
    y: 0,
    meta: null,
  },
  {
    type: 'sankey-card',
    width: 6,
    height: 3,
    x: 6,
    y: 0,
    meta: {
      mode: 'spent',
      timeFrame: {
        start: currentMonth,
        end: currentMonth,
        mode: 'sliding-window',
      },
    },
  },
  {
    type: 'credit-card-summary-card',
    width: 6,
    height: 2,
    x: 0,
    y: 3,
    meta: null,
  },
];
