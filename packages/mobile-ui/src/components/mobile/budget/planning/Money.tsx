import type { CSSProperties } from '@myfinances/components/styles';
import { theme } from '@myfinances/components/theme';

import { FinancialText } from '#components/FinancialText';
import { PrivacyFilter } from '#components/PrivacyFilter';
import { useFormat } from '#hooks/useFormat';
import { formatAccountAmount } from '#util/formatAccountAmount';

export function Money({
  value,
  isColored = false,
  isRounded = false,
  style,
}: {
  value: number;
  isColored?: boolean;
  // Whole amounts only, without the cents.
  isRounded?: boolean;
  style?: CSSProperties;
}) {
  const format = useFormat();
  return (
    <PrivacyFilter>
      <FinancialText
        style={{
          ...(isColored && {
            color:
              value < 0
                ? theme.reportsNumberNegative
                : theme.reportsNumberPositive,
          }),
          ...style,
        }}
      >
        {isRounded
          ? formatAccountAmount(Math.round(value / 100) * 100, format).replace(
              /[.,]00(?=\D*$)/,
              '',
            )
          : formatAccountAmount(value, format)}
      </FinancialText>
    </PrivacyFilter>
  );
}
