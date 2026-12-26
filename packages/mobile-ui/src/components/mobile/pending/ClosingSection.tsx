import { Trans } from 'react-i18next';

import { Text } from '@myfinances/components/text';
import { theme } from '@myfinances/components/theme';
import { View } from '@myfinances/components/view';
import * as monthUtils from '@myfinances/core/shared/months';

// The card invoices that close in the days shown.
export function ClosingSection({
  closings,
}: {
  closings: readonly { card: { id: string; name: string }; date: string }[];
}) {
  if (closings.length === 0) {
    return null;
  }

  return (
    <View
      data-testid="pending-closings"
      style={{
        flexShrink: 0,
        borderWidth: 1,
        borderColor: theme.settingsCardBorder,
        borderRadius: 14,
        backgroundColor: theme.settingsCardBackground,
      }}
    >
      <View
        style={{
          padding: 12,
          borderBottomWidth: 1,
          borderBottomColor: theme.settingsCardBorder,
        }}
      >
        <Text style={{ fontWeight: 700 }}>
          <Trans>Fechamento da fatura</Trans>
        </Text>
      </View>
      {closings.map(({ card, date }) => (
        <View
          key={card.id}
          style={{
            flexDirection: 'row',
            justifyContent: 'space-between',
            gap: 8,
            padding: 12,
          }}
        >
          <Text style={{ fontWeight: 700 }}>{card.name}</Text>
          <Text style={{ color: theme.pageTextSubdued, fontSize: 12 }}>
            {monthUtils.format(date, 'dd/MM/yyyy')}
          </Text>
        </View>
      ))}
    </View>
  );
}
