import React from 'react';
import type { CSSProperties } from 'react';

import { keyframes } from '@emotion/css';
import { SvgRefresh } from '@myfinances/components/icons/v1';
import { View } from '@myfinances/components/view';

const spin = keyframes({
  '0%': { transform: 'rotateZ(0deg)' },
  '100%': { transform: 'rotateZ(360deg)' },
});

type AnimatedRefreshProps = {
  animating: boolean;
  iconStyle?: CSSProperties;
  width?: number;
  height?: number;
};

export function AnimatedRefresh({
  animating,
  iconStyle,
  width,
  height,
}: AnimatedRefreshProps) {
  return (
    <View
      style={{
        animation: animating ? `${spin} 1s infinite linear` : undefined,
      }}
    >
      <SvgRefresh
        width={width ? width : 14}
        height={height ? height : 14}
        style={iconStyle}
      />
    </View>
  );
}
