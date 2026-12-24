import type { CSSProperties } from '@actual-app/components/styles';
import { theme } from '@actual-app/components/theme';

import { FinancialText } from '#components/FinancialText';
import { PrivacyFilter } from '#components/PrivacyFilter';
import { useFormat } from '#hooks/useFormat';
import { formatAccountAmount } from '#util/formatAccountAmount';

export function Money({
  value,
  isColored = false,
  style,
}: {
  value: number;
  isColored?: boolean;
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
        {formatAccountAmount(value, format)}
      </FinancialText>
    </PrivacyFilter>
  );
}
