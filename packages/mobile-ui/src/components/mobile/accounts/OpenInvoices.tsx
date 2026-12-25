import { Trans, useTranslation } from 'react-i18next';

import { Button } from '@myfinances/components/button';
import { Text } from '@myfinances/components/text';
import { theme } from '@myfinances/components/theme';
import { View } from '@myfinances/components/view';
import * as monthUtils from '@myfinances/core/shared/months';

import { FinancialText } from '#components/FinancialText';
import { formatInvoiceDateBR } from '#components/mobile/transactions/installments';
import { PrivacyFilter } from '#components/PrivacyFilter';
import { useCreditCardInvoices, useCreditCards } from '#credit-cards';
import { useFormat } from '#hooks/useFormat';
import { useNavigate } from '#hooks/useNavigate';
import { formatAccountAmount } from '#util/formatAccountAmount';

// What this account still has to pay on its cards: a projected expense.
export function OpenInvoices({ accountId }: { accountId: string }) {
  const { t } = useTranslation();
  const format = useFormat();
  const navigate = useNavigate();
  const { data: cards = [] } = useCreditCards();
  const { data: invoices = [] } = useCreditCardInvoices(
    monthUtils.currentDay(),
  );
  const open = invoices
    .flatMap(invoice => {
      const card = cards.find(item => item.id === invoice.card_id);
      return card?.account_id === accountId && invoice.remaining_amount > 0
        ? [{ card, invoice }]
        : [];
    })
    .sort((left, right) =>
      left.invoice.due_date.localeCompare(right.invoice.due_date),
    );

  if (open.length === 0) {
    return null;
  }

  return (
    <View
      data-testid="open-invoices"
      style={{
        flexShrink: 0,
        margin: '8px 8px 0',
        padding: '6px 10px',
        borderRadius: 10,
        border: `1px dashed ${theme.settingsCardBorder}`,
      }}
    >
      <Text style={{ fontSize: 12, color: theme.pageTextSubdued }}>
        <Trans>Despesas projetadas</Trans>
      </Text>
      {open.map(({ card, invoice }) => (
        <Button
          key={invoice.id}
          variant="bare"
          style={{
            minHeight: 40,
            justifyContent: 'space-between',
            gap: 8,
            padding: 0,
          }}
          onPress={() => {
            const query = new URLSearchParams({
              invoiceStart: invoice.period_start,
              invoiceEnd: invoice.closing_date,
              invoiceDue: invoice.due_date,
            });
            void navigate(
              `/accounts/${card.card_account_id}?${query.toString()}`,
            );
          }}
        >
          <Text style={{ textAlign: 'left' }}>
            {t('Fatura {{name}} · vence {{date}}', {
              name: card.name,
              date: formatInvoiceDateBR(invoice.due_date),
            })}
          </Text>
          <PrivacyFilter>
            <FinancialText
              style={{ color: theme.reportsNumberNegative, fontWeight: 700 }}
            >
              {formatAccountAmount(-invoice.remaining_amount, format)}
            </FinancialText>
          </PrivacyFilter>
        </Button>
      ))}
    </View>
  );
}
