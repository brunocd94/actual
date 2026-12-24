import type { CSSProperties } from '@actual-app/components/styles';

import { FinancialText } from '#components/FinancialText';
import { PrivacyFilter } from '#components/PrivacyFilter';
import { useFormat } from '#hooks/useFormat';
import { formatAccountAmount } from '#util/formatAccountAmount';

export function Amount({
  value,
  style,
}: {
  value: number;
  style?: CSSProperties;
}) {
  const format = useFormat();

  return (
    <PrivacyFilter>
      <FinancialText style={{ whiteSpace: 'nowrap', ...style }}>
        {formatAccountAmount(value, format)}
      </FinancialText>
    </PrivacyFilter>
  );
}
