import type { ReactNode } from 'react';
import { Trans } from 'react-i18next';

import { Button } from '@myfinances/components/button';
import { theme } from '@myfinances/components/theme';
import { View } from '@myfinances/components/view';

import { useNavigate } from '#hooks/useNavigate';

import { Amount } from './home/Amount';

// The invoice totals of all cards: previous, current and next, in one row.
export function HomeInvoiceSection({
  past,
  current,
  future,
}: {
  past: number;
  current: number;
  future: number;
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
        total={past}
      />
      <Column
        testId="home-current-invoice"
        title={<Trans>Fatura atual</Trans>}
        total={current}
        hasDivider
      />
      <Column
        testId="home-future-invoice"
        title={<Trans>Fatura futura</Trans>}
        total={future}
        hasDivider
      />
    </View>
  );
}

function Column({
  testId,
  title,
  total,
  hasDivider = false,
}: {
  testId: string;
  title: ReactNode;
  total: number;
  hasDivider?: boolean;
}) {
  const navigate = useNavigate();

  return (
    <Button
      variant="bare"
      data-testid={testId}
      onPress={() => void navigate('/cards')}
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
