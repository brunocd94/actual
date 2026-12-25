import { useState } from 'react';
import { Dialog, Modal, ModalOverlay } from 'react-aria-components';
import { Trans, useTranslation } from 'react-i18next';

import { css } from '@emotion/css';
import { Button } from '@myfinances/components/button';
import { Input } from '@myfinances/components/input';
import { styles } from '@myfinances/components/styles';
import { Text } from '@myfinances/components/text';
import { theme } from '@myfinances/components/theme';
import { radius, spacing } from '@myfinances/components/tokens';
import { View } from '@myfinances/components/view';

import { mobileFieldStyle } from '#components/mobile/MobileForms';
import { useAndroidBack } from '#hooks/useAndroidBack';
import {
  INSTITUTIONS,
  normalizeSearch,
  OTHER_INSTITUTION_ID,
} from '#util/institutions';

import { InstitutionLogo } from './InstitutionLogo';

const overlayClassName = css({
  position: 'fixed',
  inset: 0,
  zIndex: 3000,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  // oxlint-disable-next-line myfinances/no-color-literals
  backgroundColor: 'rgba(0, 0, 0, 0.5)',
});
const menuClassName = css({
  display: 'flex',
  width: 'min(300px, 85vw)',
  height: 'min(420px, 70%)',
  overflow: 'hidden',
  borderRadius: radius.sheet,
  backgroundColor: theme.modalBackground,
  ...styles.shadowLarge,
});
const dialogClassName = css({
  display: 'flex',
  flexDirection: 'column',
  flex: 1,
  minHeight: 0,
  outline: 'none',
});

type InstitutionPickerProps = {
  selected: string;
  onSelect: (id: string) => void;
  onClose: () => void;
};

export function InstitutionPicker({
  selected,
  onSelect,
  onClose,
}: InstitutionPickerProps) {
  const { t } = useTranslation();
  useAndroidBack(onClose);
  const [search, setSearch] = useState('');
  const query = normalizeSearch(search);
  const matches = INSTITUTIONS.filter(item =>
    normalizeSearch(item.name).includes(query),
  );
  // "Outros" stays listed, for when the search finds nothing.
  const options = [...matches, { id: OTHER_INSTITUTION_ID, name: t('Outros') }];

  // A small centered menu: clear of the status bar and of the keyboard.
  return (
    <ModalOverlay
      isOpen
      isDismissable
      onOpenChange={isOpen => {
        if (!isOpen) onClose();
      }}
      className={overlayClassName}
    >
      <Modal className={menuClassName}>
        <Dialog aria-label={t('Institution')} className={dialogClassName}>
          <View style={{ padding: spacing.sm, flexShrink: 0 }}>
            <Input
              type="search"
              aria-label={t('Buscar instituição')}
              placeholder={t('Buscar instituição')}
              value={search}
              onChangeValue={setSearch}
              // Enter must not submit the account form around this list.
              onKeyDown={event => {
                if (event.key === 'Enter') event.preventDefault();
              }}
              style={{ ...mobileFieldStyle, width: 'auto' }}
            />
          </View>
          <View
            style={{
              flex: 1,
              overflowY: 'auto',
              padding: `0 ${spacing.sm}px ${spacing.sm}px`,
            }}
          >
            {matches.length === 0 && (
              <Text
                style={{ padding: spacing.sm, color: theme.pageTextSubdued }}
              >
                <Trans>Nenhuma instituição encontrada</Trans>
              </Text>
            )}
            {options.map(option => (
              <Button
                key={option.id}
                variant="bare"
                aria-pressed={selected === option.id}
                onPress={() => onSelect(option.id)}
                style={{
                  flexShrink: 0,
                  minHeight: 48,
                  justifyContent: 'flex-start',
                  gap: spacing.md,
                }}
              >
                <InstitutionLogo id={option.id} />
                <Text style={{ flex: 1, textAlign: 'left', fontWeight: 600 }}>
                  {option.name}
                </Text>
                {selected === option.id && <Text aria-hidden="true">✓</Text>}
              </Button>
            ))}
          </View>
        </Dialog>
      </Modal>
    </ModalOverlay>
  );
}
