import { Trans } from 'react-i18next';

import { Block } from '@actual-app/components/block';
import { theme } from '@actual-app/components/theme';
import { View } from '@actual-app/components/view';
import { integerToAmount } from '@actual-app/core/shared/util';

import { FinancialText } from '#components/FinancialText';
import { ReportCard } from '#components/reports/ReportCard';
import { useCreditCardInvoices, useCreditCards } from '#credit-cards';
import { useFormat } from '#hooks/useFormat';

type CreditCardSummaryCardProps = {
  widgetId: string;
  isEditing?: boolean;
};

export function CreditCardSummaryCard({
  widgetId,
  isEditing,
}: CreditCardSummaryCardProps) {
  const { data: cards = [] } = useCreditCards();
  const { data: invoices = [] } = useCreditCardInvoices();
  const format = useFormat();
  const cardTotals = cards
    .filter(card => !card.tombstone)
    .map(card => ({
      id: card.id,
      name: card.name,
      amount: invoices
        .filter(invoice => invoice.card_id === card.id)
        .reduce((total, invoice) => total + invoice.remaining_amount, 0),
    }))
    .filter(card => card.amount > 0);
  const totalAmount = cardTotals.reduce(
    (total, card) => total + card.amount,
    0,
  );

  return (
    <ReportCard widgetId={widgetId} isEditing={isEditing}>
      <View
        style={{
          height: '100%',
          padding: 24,
          display: 'flex',
          flexDirection: 'column',
          gap: 12,
        }}
      >
        <h2 style={{ margin: 0, fontSize: 16, fontWeight: 600 }}>
          <Trans>Credit card invoices</Trans>
        </h2>
        <View
          style={{
            flex: 1,
            gap: 12,
            overflowY: 'auto',
          }}
        >
          {cardTotals.length === 0 ? (
            <Block>
              <Trans>No unpaid credit card invoices.</Trans>
            </Block>
          ) : (
            <>
              <FinancialText
                style={{
                  fontSize: 24,
                  fontWeight: 600,
                  color: theme.pageText,
                }}
              >
                {format(integerToAmount(totalAmount), 'financial')}
              </FinancialText>
              <View style={{ gap: 8 }}>
                {cardTotals.map(card => (
                  <View
                    key={card.id}
                    style={{
                      flexDirection: 'row',
                      justifyContent: 'space-between',
                      gap: 8,
                      color: theme.pageTextSubdued,
                    }}
                  >
                    <span
                      style={{
                        minWidth: 0,
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {card.name}
                    </span>
                    <FinancialText>
                      {format(integerToAmount(card.amount), 'financial')}
                    </FinancialText>
                  </View>
                ))}
              </View>
            </>
          )}
        </View>
      </View>
    </ReportCard>
  );
}
