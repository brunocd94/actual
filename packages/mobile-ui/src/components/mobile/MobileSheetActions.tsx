import type { ReactNode } from 'react';
import { Trans } from 'react-i18next';

import { Button } from '@myfinances/components/button';
import { useResponsive } from '@myfinances/components/hooks/useResponsive';
import { styles } from '@myfinances/components/styles';
import { theme } from '@myfinances/components/theme';
import { radius, spacing } from '@myfinances/components/tokens';
import { View } from '@myfinances/components/view';

type MobileSheetActionsProps = {
  onCancel: () => void;
  onConfirm: () => void;
  confirmLabel: ReactNode;
  isDestructive?: boolean;
};

export function MobileSheetActions({
  onCancel,
  onConfirm,
  confirmLabel,
  isDestructive = false,
}: MobileSheetActionsProps) {
  const { isNarrowWidth } = useResponsive();
  const touchButtonStyle = isNarrowWidth
    ? { flex: 1, height: styles.mobileMinHeight, borderRadius: radius.sm }
    : {};

  return (
    <View
      style={{
        flexDirection: 'row',
        justifyContent: isNarrowWidth ? 'stretch' : 'flex-end',
        gap: spacing.sm,
        padding: isNarrowWidth ? spacing.lg : `${spacing.lg}px 0 0`,
        flexShrink: 0,
      }}
    >
      <Button variant="normal" onPress={onCancel} style={touchButtonStyle}>
        <Trans>Cancel</Trans>
      </Button>
      <Button
        variant="primary"
        onPress={onConfirm}
        style={{
          ...touchButtonStyle,
          ...(isNarrowWidth && { flex: 1.4 }),
          ...(isDestructive && {
            // oxlint-disable-next-line myfinances/theme-token-roles
            backgroundColor: theme.errorText,
            borderColor: theme.errorText,
          }),
        }}
      >
        {confirmLabel}
      </Button>
    </View>
  );
}
