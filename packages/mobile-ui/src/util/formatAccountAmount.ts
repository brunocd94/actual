import type { UseFormatResult } from '#hooks/useFormat';

export function formatAccountAmount(value: number, format: UseFormatResult) {
  if (format.currency.code) {
    return format(value, 'financial');
  }
  const sign = value < 0 ? '-' : '';
  return `${sign}R$ ${format(Math.abs(value), 'financial')}`;
}
