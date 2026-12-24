import type { FocusEvent } from 'react';
import { memo, useEffect, useState } from 'react';

import { styles } from '@actual-app/components/styles';
import { amountToInteger, integerToAmount } from '@actual-app/core/shared/util';

import { AmountInput as LegacyAmountInput } from '#components/util/AmountInput';
import { useSyncedPref } from '#hooks/useSyncedPref';

export type SplitAmountInputProps = {
  value: number;
  negate?: boolean;
  onEnter?: () => void;
  onChange?: (value: number) => void;
  onFocus?: (event: FocusEvent<HTMLInputElement>) => void;
  onBlur?: (event: FocusEvent<HTMLElement>) => void;
  autoFocus?: boolean;
  disabled?: boolean;
};

export const SplitAmountInput = memo(function SplitAmountInput({
  autoFocus = false,
  disabled,
  negate = false,
  onBlur,
  onChange,
  onEnter,
  onFocus,
  value,
}: SplitAmountInputProps) {
  const [hideFraction] = useSyncedPref('hideFraction');
  const [focused, setFocused] = useState(autoFocus);

  useEffect(() => {
    if (autoFocus) {
      setFocused(true);
    }
  }, [autoFocus]);

  return (
    <LegacyAmountInput
      autoDecimals={String(hideFraction) !== 'true'}
      disabled={disabled}
      focused={focused}
      inputStyle={{
        ...styles.smallText,
        textAlign: 'right',
        minWidth: 0,
      }}
      onBlur={event => {
        setFocused(false);
        onBlur?.(event);
      }}
      onEnter={() => onEnter?.()}
      onFocus={event => {
        setFocused(true);
        onFocus?.(event);
      }}
      onUpdate={amount => {
        const nextAmount = integerToAmount(amount);
        if (nextAmount !== value) {
          onChange?.(nextAmount);
        }
      }}
      style={{ marginRight: 8 }}
      value={amountToInteger(value)}
      zeroSign={negate ? '-' : '+'}
    />
  );
});
