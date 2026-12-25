import { memo, useEffect, useState } from 'react';
import type { FocusEvent } from 'react';

import { styles } from '@myfinances/components/styles';
import * as Platform from '@myfinances/core/shared/platform';

import { showSoftKeyboard } from '#util/softKeyboard';

import { FocusableAmountInput } from './FocusableAmountInput';
import type { FocusableAmountInputProps } from './FocusableAmountInput';

export type AmountInputProps = Omit<
  FocusableAmountInputProps,
  'onFocus' | 'onEnter' | 'focused'
> & {
  autoFocus?: boolean;
  negate?: boolean;
  onChange?: (value: number) => void;
  variant?: 'normal' | 'large';
  disableNativeAutoFocusOnIOS?: boolean;
  onEnter?: () => void;
  onFocus?: (event?: FocusEvent<HTMLInputElement>) => void;
};

export const AmountInput = memo(function AmountInput({
  autoFocus = false,
  disableNativeAutoFocusOnIOS = false,
  disabled,
  inputRef,
  negate = false,
  onBlur,
  onChange,
  onEnter,
  onFocus,
  value,
  variant = 'normal',
  ...props
}: AmountInputProps) {
  const fallbackAutoFocus =
    autoFocus && !(disableNativeAutoFocusOnIOS && Platform.isIOSAgent);
  const [focused, setFocused] = useState(fallbackAutoFocus);

  useEffect(() => {
    if (fallbackAutoFocus) {
      setFocused(true);
    }
  }, [fallbackAutoFocus]);

  useEffect(() => {
    if (!fallbackAutoFocus) return;
    // After the field has been focused and the screen has slid in.
    const timer = window.setTimeout(showSoftKeyboard, 300);
    return () => window.clearTimeout(timer);
  }, [fallbackAutoFocus]);

  return (
    <FocusableAmountInput
      {...props}
      disabled={disabled}
      focused={focused}
      inputRef={inputRef}
      onBlur={event => {
        setFocused(false);
        onBlur?.(event);
      }}
      onEnter={() => onEnter?.()}
      onFocus={event => {
        setFocused(true);
        onFocus?.(event);
      }}
      onUpdateAmount={onChange}
      sign={value === 0 ? undefined : value < 0 ? '-' : '+'}
      focusedStyle={
        variant === 'large'
          ? {
              width: 'auto',
              padding: '5px',
              paddingLeft: '20px',
              paddingRight: '20px',
              minWidth: '100%',
            }
          : undefined
      }
      style={props.style}
      textStyle={
        variant === 'large'
          ? { ...styles.veryLargeText, textAlign: 'center' }
          : undefined
      }
      value={value}
      zeroSign={negate ? '-' : '+'}
    />
  );
});
