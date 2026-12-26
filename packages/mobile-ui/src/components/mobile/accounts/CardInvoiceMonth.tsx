import { useEffect, useEffectEvent } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router';

import { theme } from '@myfinances/components/theme';
import { View } from '@myfinances/components/view';
import * as monthUtils from '@myfinances/core/shared/months';
import type { CreditCardEntity } from '@myfinances/core/types/models';

import { FinancialText } from '#components/FinancialText';
import { MobileMonthPicker } from '#components/mobile/MobileMonthPicker';
import { useCreditCardInvoices } from '#credit-cards';
import { useFormat } from '#hooks/useFormat';
import { useLocale } from '#hooks/useLocale';
import { useSelectedMonth } from '#hooks/useSelectedMonth';
import { formatAccountAmount } from '#util/formatAccountAmount';
import { getDueInvoicePath } from '#util/invoicePath';

// The month of the invoice on screen, the one that falls due in it.
export function CardInvoiceMonth({ card }: { card: CreditCardEntity }) {
  const { t } = useTranslation();
  const locale = useLocale();
  const format = useFormat();
  const [searchParams, setSearchParams] = useSearchParams();
  const [selectedMonth, setSelectedMonth] = useSelectedMonth();
  const invoiceDue = searchParams.get('invoiceDue');
  const carried = Number(searchParams.get('invoiceCarried') ?? 0);
  const month = invoiceDue?.slice(0, 7) ?? selectedMonth;
  const { data: invoices } = useCreditCardInvoices(
    monthUtils.lastDayOfMonth(monthUtils.addMonths(month, 2)),
  );

  function showMonth(next: string) {
    const [, query] = getDueInvoicePath(card, next, invoices ?? []).split('?');
    const params = new URLSearchParams(searchParams);
    params.delete('invoiceCarried');
    new URLSearchParams(query).forEach((value, key) => params.set(key, value));
    setSelectedMonth(next);
    setSearchParams(params, { replace: true });
  }

  // Opened from a link to one invoice, every other screen follows its month.
  const followLink = useEffectEvent(() => {
    if (invoiceDue) {
      setSelectedMonth(invoiceDue.slice(0, 7));
    }
  });
  useEffect(() => followLink(), [invoiceDue]);

  // Opened from the card itself, it starts on the month being looked at.
  const openInvoice = useEffectEvent(() => {
    if (!invoiceDue && invoices && !searchParams.get('reconcile')) {
      showMonth(selectedMonth);
    }
  });
  useEffect(() => openInvoice(), [invoiceDue, invoices]);

  return (
    <View
      data-testid="card-invoice-month"
      style={{ alignItems: 'center', padding: '10px 10px 0' }}
    >
      <MobileMonthPicker month={month} onChange={showMonth} />
      {invoiceDue && (
        <View style={{ fontSize: 12, color: theme.pageTextSubdued }}>
          {t('Invoice due {{date}}', {
            date: monthUtils.format(invoiceDue, 'dd/MM/yyyy', locale),
          })}
        </View>
      )}
      {carried > 0 && (
        <View style={{ color: theme.warningText, fontSize: 12 }}>
          <span>
            <Trans>Inclui da fatura anterior:</Trans>{' '}
            <FinancialText>
              {formatAccountAmount(carried, format)}
            </FinancialText>
          </span>
        </View>
      )}
    </View>
  );
}
