import { Trans, useTranslation } from 'react-i18next';

import { theme } from '@myfinances/components/theme';
import { View } from '@myfinances/components/view';
import * as monthUtils from '@myfinances/core/shared/months';
import { q } from '@myfinances/core/shared/query';

import { useCreditCardInvoices, useCreditCards } from '#credit-cards';
import { useLocale } from '#hooks/useLocale';
import { useQuery } from '#hooks/useQuery';

import { Amount } from './Amount';
import { HomeCard } from './HomeCard';
import { getInstallmentsByMonth } from './homeInsights';

type Installment = {
  account: string;
  date: string;
  amount: number;
  invoice_month: string | null;
};

const MONTHS_SHOWN = 4;

// How much of the coming invoices installments already take.
export function InstallmentsView() {
  const { t } = useTranslation();
  const locale = useLocale();
  const month = monthUtils.currentMonth();
  const { data: cards = [] } = useCreditCards();
  const { data: invoices = [] } = useCreditCardInvoices(
    monthUtils.lastDayOfMonth(monthUtils.addMonths(month, 36)),
  );
  const { data: installments } = useQuery<Installment>(
    () =>
      q('transactions')
        .filter({ notes: { $like: '%[installment:%' }, amount: { $lt: 0 } })
        .select(['account', 'date', 'amount', 'invoice_month']),
    [],
  );
  const months = getInstallmentsByMonth(
    installments ?? [],
    cards.filter(card => !card.tombstone),
    invoices,
    month,
  );

  // The later months are added up in one row, so the rows match the total.
  const rows = months.slice(0, MONTHS_SHOWN).map(item => ({
    key: item.month,
    label: monthUtils.format(item.month, 'MMM/yy', locale),
    amount: item.amount,
  }));
  const later = months.slice(MONTHS_SHOWN);
  if (later.length > 0) {
    rows.push({
      key: 'later',
      label: t('Próximas'),
      amount: later.reduce((sum, item) => sum + item.amount, 0),
    });
  }

  return (
    <HomeCard
      testId="home-installments"
      title={<Trans>Parcelas futuras</Trans>}
    >
      {months.length === 0 ? (
        <View style={{ fontSize: 12, color: theme.pageTextSubdued }}>
          <Trans>Nenhuma parcela nos próximos meses.</Trans>
        </View>
      ) : (
        <>
          {rows.map(row => (
            <View
              key={row.key}
              style={{
                flexDirection: 'row',
                justifyContent: 'space-between',
                gap: 8,
              }}
            >
              <View>{row.label}</View>
              <Amount value={row.amount} style={{ fontWeight: 700 }} />
            </View>
          ))}
          <View
            style={{
              flexDirection: 'row',
              justifyContent: 'space-between',
              paddingTop: 6,
              borderTop: `1px solid ${theme.settingsCardBorder}`,
              color: theme.pageTextSubdued,
            }}
          >
            <Trans>Total comprometido</Trans>
            <Amount
              value={months.reduce((sum, item) => sum + item.amount, 0)}
            />
          </View>
        </>
      )}
    </HomeCard>
  );
}
