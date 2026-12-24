import { theme } from '@myfinances/components/theme';

import { AppCreditCardIcon } from '#components/mobile/AppIcons';
import { useCreditCards } from '#credit-cards';

// Marks a transaction made on a credit card, or paying one.
export function CardMarker({
  accountIds,
}: {
  accountIds: Array<string | null | undefined>;
}) {
  const { data: cards = [] } = useCreditCards();
  const isCard = cards.some(
    card => card.card_account_id && accountIds.includes(card.card_account_id),
  );

  return isCard ? (
    <AppCreditCardIcon
      size={16}
      style={{ marginRight: 6, flexShrink: 0, color: theme.pageText }}
    />
  ) : null;
}
