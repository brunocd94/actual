import type { ReactNode } from 'react';

import { styles } from '@myfinances/components/styles';
import { theme } from '@myfinances/components/theme';
import { spacing } from '@myfinances/components/tokens';
import { View } from '@myfinances/components/view';

type EmptyMessageProps = {
  children: ReactNode;
};

export function EmptyMessage({ children }: EmptyMessageProps) {
  return (
    <View
      style={{
        ...styles.smallText,
        flex: 1,
        padding: spacing.xl,
        alignItems: 'center',
        justifyContent: 'center',
        fontStyle: 'italic',
        color: theme.pageTextSubdued,
        backgroundColor: theme.tableBackground,
      }}
    >
      {children}
    </View>
  );
}
