import { theme } from '@actual-app/components/theme';

export const planningCardStyle = {
  flexShrink: 0,
  gap: 8,
  padding: 12,
  border: `1px solid ${theme.settingsCardBorder}`,
  borderRadius: 10,
  backgroundColor: theme.settingsCardBackground,
};

export const planningViewStyle = {
  flex: 1,
  minHeight: 0,
  overflowY: 'auto' as const,
  gap: 10,
  // Leaves room for the floating button.
  padding: '10px 10px 90px',
};
