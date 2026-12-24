import type { UseFormatResult } from '#hooks/useFormat';

export function formatAccountAmount(value: number, format: UseFormatResult) {
  // With the default currency, `format` already writes the symbol.
  if (format.currency.code || format(0, 'financial').includes('R$')) {
    return format(value, 'financial');
  }
  const sign = value < 0 ? '-' : '';
  return `${sign}R$ ${format(Math.abs(value), 'financial')}`;
}
