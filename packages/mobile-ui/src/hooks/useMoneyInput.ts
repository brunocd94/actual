import type { ChangeEvent, SyntheticEvent } from 'react';

import { getNumberFormat } from '@myfinances/core/shared/util';

export const MONEY_PREFIX = 'R$';

// Money is typed from the cents up, as in banking apps: 12345 is 123,45.
export function formatTypedCents(text: string) {
  const sign = text.includes('-') ? '-' : '';
  const digits = text.replace(/\D/g, '');
  const cents = Number(digits);
  // Nothing typed yet, or only zeros: leave the field to its placeholder.
  if (!cents) return sign;
  const { formatter } = getNumberFormat({
    format: getNumberFormat().value,
    decimalPlaces: 2,
  });
  return sign + formatter.format(cents / 100);
}

// Digits enter from the right, so a caret placed anywhere else is misleading.
// A selection is left alone, to be replaced by what is typed.
export function keepCaretAtEnd(event: SyntheticEvent<HTMLInputElement>) {
  const input = event.currentTarget;
  const end = input.value.length;
  if (
    input.selectionStart === input.selectionEnd &&
    input.selectionStart !== end
  ) {
    input.setSelectionRange(end, end);
  }
}

// Props for a money field. The stored value has no currency prefix.
export function useMoneyInput(
  value: string,
  onChange: (value: string) => void,
) {
  const text = /[1-9]/.test(value) || value === '-' ? value : '';

  return {
    value: text ? `${MONEY_PREFIX} ${text}` : '',
    placeholder: `${MONEY_PREFIX} 0,00`,
    inputMode: 'decimal' as const,
    onSelect: keepCaretAtEnd,
    onChange(event: ChangeEvent<HTMLInputElement>) {
      // The caret goes to the end, where the next cent is typed.
      onChange(
        formatTypedCents(event.currentTarget.value.replace(MONEY_PREFIX, '')),
      );
    },
  };
}
