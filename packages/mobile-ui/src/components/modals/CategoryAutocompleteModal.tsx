import { Trans, useTranslation } from 'react-i18next';

import { Button } from '@myfinances/components/button';

import { MobileSheet } from '#components/mobile/MobileSheet';
import { getCategoryPickerGroups } from '#components/mobile/picker/categoryGroups';
import { OptionList } from '#components/mobile/picker/OptionList';
import { useCategories } from '#hooks/useCategories';
import type { Modal as ModalType } from '#modals/modalsSlice';

type CategoryAutocompleteModalProps = Extract<
  ModalType,
  { name: 'category-autocomplete' }
>['options'];

export function CategoryAutocompleteModal({
  title,
  categoryGroups,
  onSelect,
  showHiddenCategories,
  showNoneOption,
  closeOnSelect = true,
  onClose,
}: CategoryAutocompleteModalProps) {
  const { t } = useTranslation();
  const { data: { grouped } = { grouped: [] } } = useCategories();
  const groups = getCategoryPickerGroups(categoryGroups ?? grouped, {
    showHidden: showHiddenCategories,
  });
  const options = groups.flatMap(group => group.options);

  return (
    <MobileSheet
      name="category-autocomplete"
      title={title || t('Category')}
      onClose={onClose}
    >
      {({ close }) => (
        <>
          <OptionList
            groups={groups}
            selected={[]}
            onSelect={id => {
              onSelect(
                id,
                options.find(item => item.value === id)?.label ?? '',
              );
              if (closeOnSelect) close();
            }}
          />
          {showNoneOption && (
            <Button
              variant="normal"
              onPress={() => {
                onSelect(null, '');
                close();
              }}
              style={{ margin: 8, minHeight: 40, flexShrink: 0 }}
            >
              <Trans>Uncategorized</Trans>
            </Button>
          )}
        </>
      )}
    </MobileSheet>
  );
}
