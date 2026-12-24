import React from 'react';

import { Block } from '@myfinances/components/block';
import { AnimatedLoading } from '@myfinances/components/icons/AnimatedLoading';
import { styles } from '@myfinances/components/styles';
import { theme } from '@myfinances/components/theme';
import { View } from '@myfinances/components/view';

type LoadingIndicatorProps = {
  message?: string;
};

export const LoadingIndicator = ({ message }: LoadingIndicatorProps) => {
  return (
    <View
      style={{
        flex: 1,
        gap: 20,
        justifyContent: 'center',
        alignItems: 'center',
        ...styles.delayedFadeIn,
      }}
    >
      {message && (
        <Block style={{ marginBottom: 20, fontSize: 18 }}>{message}</Block>
      )}
      <AnimatedLoading
        style={{ width: 25, height: 25, color: theme.pageTextDark }}
      />
    </View>
  );
};
