import type { ReactNode } from 'react';
import { Trans } from 'react-i18next';

import { Button } from '@myfinances/components/button';
import { theme } from '@myfinances/components/theme';
import { View } from '@myfinances/components/view';

import { Amount } from './home/Amount';

type InvoiceTotal = { month: string; total: number; onPress: () => void };

// The invoice totals of all cards: previous, current and next, in one row.
export function HomeInvoiceSection({
  past,
  current,
  future,
}: {
  past: InvoiceTotal;
  current: InvoiceTotal;
  future: InvoiceTotal;
}) {
  return (
    <View
      data-testid="home-invoices"
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
        paddingTop: 4,
        borderTop: `1px solid ${theme.settingsCardBorder}`,
      }}
    >
      <Column
        testId="home-past-invoice"
        title={<Trans>Fatura passada</Trans>}
        month={past.month}
        total={past.total}
        onPress={past.onPress}
      />
      <Column
        testId="home-current-invoice"
        title={<Trans>Fatura atual</Trans>}
        month={current.month}
        total={current.total}
        onPress={current.onPress}
        hasDivider
      />
      <Column
        testId="home-future-invoice"
        title={<Trans>Fatura futura</Trans>}
        month={future.month}
        total={future.total}
        onPress={future.onPress}
        hasDivider
      />
    </View>
  );
}

function Column({
  testId,
  title,
  month,
  total,
  onPress,
  hasDivider = false,
}: {
  testId: string;
  title: ReactNode;
  month: string;
  total: number;
  onPress: () => void;
  hasDivider?: boolean;
}) {
  return (
    <Button
      variant="bare"
      data-testid={testId}
      onPress={onPress}
      style={{
        flexDirection: 'column',
        alignItems: 'center',
        gap: 2,
        minWidth: 0,
        minHeight: 44,
        padding: '2px 0',
        borderRadius: 0,
        ...(hasDivider && {
          borderLeft: `1px solid ${theme.settingsCardBorder}`,
        }),
      }}
    >
      <View style={{ fontSize: 12, fontWeight: 700 }}>{title}</View>
      <View style={{ fontSize: 11, color: theme.pageTextSubdued }}>
        ({month})
      </View>
      <Amount
        value={total}
        style={{
          fontSize: 15,
          fontWeight: 800,
          color: theme.reportsNumberNegative,
        }}
      />
    </Button>
  );
}
