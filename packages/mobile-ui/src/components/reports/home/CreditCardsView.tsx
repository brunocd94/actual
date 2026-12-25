import { Trans } from 'react-i18next';

import { theme } from '@myfinances/components/theme';
import { View } from '@myfinances/components/view';

import { InstitutionLogo } from '#components/mobile/accounts/InstitutionLogo';
import {
  useCreditCardInvoices,
  useCreditCards,
  useCreditCardUsedLimits,
} from '#credit-cards';
import { useNavigate } from '#hooks/useNavigate';
import { getDefaultAccountColor } from '#util/accountColor';
import { findInstitutionId } from '#util/institutions';

import { Amount } from './Amount';
import { getCardTotals } from './cardTotals';
import { HomeCard } from './HomeCard';

// What is still to pay and the limit of each card.
export function CreditCardsView() {
  const navigate = useNavigate();
  const { data: cards = [] } = useCreditCards();
  const { data: invoices = [] } = useCreditCardInvoices();
  const { data: usedLimits = {} } = useCreditCardUsedLimits();
  const cardTotals = getCardTotals(cards, invoices);

  return (
    <HomeCard
      testId="home-credit-cards"
      title={<Trans>Resumo dos cartões</Trans>}
      actionLabel={<Trans>Ver cartões</Trans>}
      onAction={() => void navigate('/cards')}
    >
      {cardTotals.length === 0 && (
        <View style={{ color: theme.pageTextSubdued }}>
          <Trans>Nenhum cartão cadastrado.</Trans>
        </View>
      )}
      {cardTotals.map(({ card, amount }) => {
        const color = card.color || getDefaultAccountColor(card.name);
        const used = usedLimits[card.id] ?? 0;
        return (
          <View
            key={card.id}
            data-testid="home-credit-card"
            style={{
              gap: 4,
              paddingLeft: 8,
              borderLeft: `4px solid ${color}`,
              borderRadius: 4,
            }}
          >
            <View
              style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}
            >
              <InstitutionLogo
                id={findInstitutionId(card.institution || card.name)}
                size={28}
              />
              <View
                style={{
                  flex: 1,
                  minWidth: 0,
                  display: 'block',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                  fontWeight: 700,
                }}
              >
                {card.name}
              </View>
              <Amount
                value={amount}
                style={{ fontWeight: 700, color: theme.reportsNumberNegative }}
              />
            </View>
            {card.limit_amount > 0 && (
              <>
                <View
                  aria-hidden="true"
                  style={{
                    height: 6,
                    borderRadius: 6,
                    overflow: 'hidden',
                    backgroundColor: theme.tableBorder,
                  }}
                >
                  <View
                    style={{
                      height: '100%',
                      width: `${Math.min(100, (used / card.limit_amount) * 100)}%`,
                      backgroundColor: color,
                    }}
                  />
                </View>
                <View
                  style={{
                    flexDirection: 'row',
                    justifyContent: 'space-between',
                    gap: 8,
                    fontSize: 11,
                    color: theme.pageTextSubdued,
                  }}
                >
                  <View style={{ flexDirection: 'row', gap: 4 }}>
                    <Trans>Usado</Trans>
                    <Amount value={used} />
                  </View>
                  <View style={{ flexDirection: 'row', gap: 4 }}>
                    <Trans>Disponível</Trans>
                    <Amount value={Math.max(card.limit_amount - used, 0)} />
                  </View>
                </View>
              </>
            )}
          </View>
        );
      })}
      {cardTotals.length > 1 && (
        <View
          style={{
            flexDirection: 'row',
            justifyContent: 'space-between',
            paddingTop: 6,
            borderTop: `1px solid ${theme.settingsCardBorder}`,
            color: theme.pageTextSubdued,
          }}
        >
          <Trans>Total</Trans>
          <Amount
            value={cardTotals.reduce((sum, item) => sum + item.amount, 0)}
          />
        </View>
      )}
    </HomeCard>
  );
}
