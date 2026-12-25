import { useState } from 'react';
import { Trans, useTranslation } from 'react-i18next';

import { Button } from '@myfinances/components/button';
import { SvgTag } from '@myfinances/components/icons/v1';
import { Text } from '@myfinances/components/text';
import { theme } from '@myfinances/components/theme';
import { spacing } from '@myfinances/components/tokens';

import { mobileFieldStyle } from '#components/mobile/MobileForms';
import { OptionList } from '#components/mobile/picker/OptionList';
import { PickerSheet } from '#components/mobile/picker/PickerSheet';
import { useTags } from '#hooks/useTags';

type TagPickerProps = {
  // Tag names, without the '#'.
  value: string[];
  onChange: (value: string[]) => void;
  disabled?: boolean;
};

// Only tags registered beforehand can be picked.
export function TagPicker({ value, onChange, disabled }: TagPickerProps) {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const { data: tags = [] } = useTags();
  const registered = tags.map(item => item.tag);
  // One written before this rule stays listed, so it can be taken off.
  const names = [
    ...registered,
    ...value.filter(name => !registered.includes(name)),
  ];

  return (
    <>
      <Button
        variant="bare"
        aria-label={t('Tags')}
        aria-haspopup="dialog"
        data-testid="tags-field"
        isDisabled={disabled}
        onPress={() => setIsOpen(true)}
        style={{
          ...mobileFieldStyle,
          width: 'auto',
          flexShrink: 0,
          gap: spacing.sm,
          justifyContent: 'flex-start',
          textAlign: 'left',
          fontWeight: 400,
          ...(disabled && { opacity: 0.6 }),
        }}
      >
        <SvgTag width={17} height={17} style={{ flexShrink: 0 }} />
        <Text
          style={{
            ...(value.length === 0 && {
              color: theme.formInputTextPlaceholder,
            }),
          }}
        >
          {value.length > 0
            ? value.map(name => `#${name}`).join(' ')
            : t('Selecionar tags')}
        </Text>
      </Button>
      {isOpen && (
        <PickerSheet title={t('Tags')} onClose={() => setIsOpen(false)}>
          {names.length === 0 ? (
            <Text
              style={{
                padding: spacing.lg,
                textAlign: 'center',
                color: theme.pageTextSubdued,
              }}
            >
              <Trans>
                Nenhuma tag cadastrada. Cadastre em Categorias, na aba Tags.
              </Trans>
            </Text>
          ) : (
            <OptionList
              groups={[
                {
                  options: names.map(name => ({
                    value: name,
                    label: `#${name}`,
                  })),
                },
              ]}
              selected={value}
              onSelect={name =>
                onChange(
                  value.includes(name)
                    ? value.filter(item => item !== name)
                    : [...value, name],
                )
              }
            />
          )}
          <Button
            variant="primary"
            onPress={() => setIsOpen(false)}
            style={{ minHeight: 44, margin: spacing.md, flexShrink: 0 }}
          >
            <Trans>Concluir</Trans>
          </Button>
        </PickerSheet>
      )}
    </>
  );
}
