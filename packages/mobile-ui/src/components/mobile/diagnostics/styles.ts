import { theme } from '@actual-app/components/theme';
import * as monthUtils from '@actual-app/core/shared/months';

export const cardStyle = {
  flexShrink: 0,
  gap: 8,
  padding: 12,
  borderWidth: 1,
  borderColor: theme.settingsCardBorder,
  borderRadius: 12,
  backgroundColor: theme.settingsCardBackground,
};

// Entry dates have no time of day, even when the preferred format shows it.
export function formatDay(date: string, dateFormat: string) {
  return monthUtils.format(date, dateFormat.split(' ')[0]);
}
