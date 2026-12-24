import React from 'react';
import type { ComponentPropsWithoutRef, ElementType } from 'react';

import { styles } from '@myfinances/components/styles';
import type { CSSProperties } from '@myfinances/components/styles';
import { Text } from '@myfinances/components/text';

type FinancialTextProps<T extends ElementType = typeof Text> = {
  as?: T;
  style?: CSSProperties;
} & Omit<ComponentPropsWithoutRef<T>, 'style' | 'as'>;

export function FinancialText<T extends ElementType = typeof Text>({
  as,
  style,
  ...props
}: FinancialTextProps<T>) {
  const Component = as ?? Text;

  return <Component {...props} style={{ ...style, ...styles.tnum }} />;
}
