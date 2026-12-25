import { LEGACY_CHART_COLORS } from '@myfinances/components/color-picker';
import { View } from '@myfinances/components/view';
import type {
  AccountEntity,
  CreditCardEntity,
} from '@myfinances/core/types/models';

import { AccountBadge } from '#components/mobile/accounts/AccountBadge';

import type { PickerGroup } from './OptionList';

// Cards read as "institution - card - brand".
export function getCardLabel(
  card: Pick<CreditCardEntity, 'name' | 'institution' | 'brand'>,
) {
  return [card.institution, card.name, card.brand].filter(Boolean).join(' - ');
}

// The given accounts, with the ones that are card ledgers in their own group.
export function getAccountGroups(
  accounts: AccountEntity[],
  cards: CreditCardEntity[],
  titles: { accounts: string; cards: string },
): PickerGroup[] {
  const cardOf = new Map(cards.map(card => [card.card_account_id, card]));

  return [
    {
      label: titles.accounts,
      options: accounts
        .filter(account => !cardOf.has(account.id))
        .map(account => ({
          value: account.id,
          label: account.name,
          icon: <AccountBadge account={account} />,
        })),
    },
    {
      label: titles.cards,
      options: accounts.flatMap(account => {
        const card = cardOf.get(account.id);
        // A deleted card takes no new entries.
        return card && !card.tombstone
          ? [
              {
                value: account.id,
                label: getCardLabel(card),
                icon: (
                  <View
                    style={{
                      width: 16,
                      height: 16,
                      margin: '0 8px',
                      flexShrink: 0,
                      borderRadius: 4,
                      backgroundColor: card.color || LEGACY_CHART_COLORS[0],
                    }}
                  />
                ),
              },
            ]
          : [];
      }),
    },
  ].filter(group => group.options.length > 0);
}
