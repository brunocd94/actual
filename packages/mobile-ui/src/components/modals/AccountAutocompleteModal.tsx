import { useTranslation } from 'react-i18next';

import { MobileSheet } from '#components/mobile/MobileSheet';
import { getAccountGroups } from '#components/mobile/picker/accountGroups';
import { OptionList } from '#components/mobile/picker/OptionList';
import { useCreditCards } from '#credit-cards';
import { useAccounts } from '#hooks/useAccounts';
import type { Modal as ModalType } from '#modals/modalsSlice';

type AccountAutocompleteModalProps = Extract<
  ModalType,
  { name: 'account-autocomplete' }
>['options'];

export function AccountAutocompleteModal({
  onSelect,
  includeClosedAccounts,
  hiddenAccounts,
  onClose,
}: AccountAutocompleteModalProps) {
  const { t } = useTranslation();
  const { data: accounts = [] } = useAccounts();
  const { data: cards = [] } = useCreditCards();
  const shown = accounts.filter(
    account =>
      (includeClosedAccounts || !account.closed) &&
      !hiddenAccounts?.includes(account.id),
  );

  return (
    <MobileSheet
      name="account-autocomplete"
      title={t('Account')}
      onClose={onClose}
    >
      {({ close }) => (
        <OptionList
          groups={getAccountGroups(shown, cards, {
            accounts: t('Accounts'),
            cards: t('Credit cards'),
          })}
          selected={[]}
          onSelect={id => {
            onSelect(id, accounts.find(item => item.id === id)?.name ?? '');
            close();
          }}
        />
      )}
    </MobileSheet>
  );
}
