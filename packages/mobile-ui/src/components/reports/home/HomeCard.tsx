import type { ReactNode } from 'react';

import { Button } from '@myfinances/components/button';
import { theme } from '@myfinances/components/theme';
import { View } from '@myfinances/components/view';

// The box every view on the home screen is drawn in.
export function HomeCard({
  testId,
  title,
  actionLabel,
  onAction,
  children,
}: {
  testId: string;
  title: ReactNode;
  actionLabel?: ReactNode;
  onAction?: () => void;
  children: ReactNode;
}) {
  return (
    <View
      data-testid={testId}
      style={{
        flexShrink: 0,
        gap: 8,
        padding: 12,
        border: `1px solid ${theme.settingsCardBorder}`,
        borderRadius: 10,
        backgroundColor: theme.settingsCardBackground,
      }}
    >
      {/* A tinted band up to the edges, so the title stands apart. */}
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
          margin: '-12px -12px 2px',
          padding: '8px 12px',
          minHeight: 40,
          borderRadius: '9px 9px 0 0',
          borderBottom: `1px solid ${theme.settingsCardBorder}`,
          backgroundColor: `color-mix(in srgb, ${theme.buttonPrimaryBackground} 14%, transparent)`,
        }}
      >
        <View style={{ fontWeight: 700, fontSize: 14 }}>{title}</View>
        {onAction && (
          <Button
            variant="bare"
            onPress={onAction}
            style={{ fontSize: 12, color: theme.pageTextLink }}
          >
            {actionLabel}
          </Button>
        )}
      </View>
      {children}
    </View>
  );
}
