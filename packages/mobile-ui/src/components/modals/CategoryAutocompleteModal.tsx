import React from 'react';
import { Trans, useTranslation } from 'react-i18next';

import { Button } from '@actual-app/components/button';
import { useResponsive } from '@actual-app/components/hooks/useResponsive';
import { theme } from '@actual-app/components/theme';
import { View } from '@actual-app/components/view';
import * as monthUtils from '@actual-app/core/shared/months';

import { CategoryAutocomplete } from '#components/autocomplete/CategoryAutocomplete';
import {
  Modal,
  ModalCloseButton,
  ModalHeader,
  ModalTitle,
} from '#components/common/Modal';
import { SectionLabel } from '#components/forms';
import { CategoryFilterList } from '#components/mobile/accounts/CategoryFilterList';
import { SheetNameProvider } from '#hooks/useSheetName';
import type { Modal as ModalType } from '#modals/modalsSlice';

type CategoryAutocompleteModalProps = Extract<
  ModalType,
  { name: 'category-autocomplete' }
>['options'];

export function CategoryAutocompleteModal({
  title,
  simple,
  month,
  onSelect,
  categoryGroups,
  showHiddenCategories,
  showNoneOption,
  closeOnSelect,
  clearOnSelect,
  onClose,
}: CategoryAutocompleteModalProps) {
  const { t } = useTranslation();
  const { isNarrowWidth } = useResponsive();

  const defaultAutocompleteProps = {
    containerProps: { style: { height: isNarrowWidth ? '90vh' : 275 } },
  };
  const simpleGroups = (categoryGroups ?? []).filter(
    group => showHiddenCategories || !group.hidden,
  );
  const simpleCategories = simpleGroups.flatMap(group =>
    (group.categories ?? []).filter(
      category => showHiddenCategories || !category.hidden,
    ),
  );

  return (
    <Modal
      name="category-autocomplete"
      noAnimation={!isNarrowWidth}
      onClose={onClose}
      containerProps={{
        style: {
          height: isNarrowWidth
            ? 'calc(var(--visual-viewport-height) * 0.85)'
            : 275,
          backgroundColor: theme.menuAutoCompleteBackground,
        },
      }}
    >
      {({ state }) => (
        <>
          {isNarrowWidth && (
            <ModalHeader
              title={
                <ModalTitle
                  title={title || t('Category')}
                  getStyle={() => ({ color: theme.menuAutoCompleteText })}
                />
              }
              rightContent={
                <ModalCloseButton
                  onPress={() => state.close()}
                  style={{ color: theme.menuAutoCompleteText }}
                />
              }
            />
          )}
          <View>
            {!isNarrowWidth && (
              <SectionLabel
                title={t('Category')}
                style={{
                  alignSelf: 'center',
                  color: theme.menuAutoCompleteText,
                  marginBottom: 10,
                }}
              />
            )}
            <View style={{ flex: 1 }}>
              <SheetNameProvider
                name={month ? monthUtils.sheetForMonth(month) : ''}
              >
                {simple ? (
                  <View style={{ overflowY: 'auto', padding: 6 }}>
                    <CategoryFilterList
                      groups={simpleGroups}
                      categories={simpleCategories}
                      onSelectCategory={id => {
                        const category = simpleCategories.find(
                          item => item.id === id,
                        );
                        if (category) onSelect(id, category.name);
                        state.close();
                      }}
                    />
                  </View>
                ) : (
                  <CategoryAutocomplete
                    focused
                    embedded
                    closeOnBlur={false}
                    closeOnSelect={closeOnSelect}
                    clearOnSelect={clearOnSelect}
                    showSplitOption={false}
                    onClose={() => state.close()}
                    {...defaultAutocompleteProps}
                    onSelect={onSelect}
                    categoryGroups={categoryGroups}
                    showHiddenCategories={showHiddenCategories}
                    value={null}
                  />
                )}
              </SheetNameProvider>
            </View>
            {showNoneOption && (
              <View style={{ flexShrink: 0, padding: 5 }}>
                <Button
                  variant="menu"
                  onPress={() => {
                    onSelect(null, '');
                    state.close();
                  }}
                >
                  <Trans>Uncategorized</Trans>
                </Button>
              </View>
            )}
          </View>
        </>
      )}
    </Modal>
  );
}
