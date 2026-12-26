import { useState } from 'react';
import type { ReactNode } from 'react';
import { Trans, useTranslation } from 'react-i18next';

import { Button } from '@myfinances/components/button';
import { SvgCheckmark } from '@myfinances/components/icons/v1';
import { Input } from '@myfinances/components/input';
import { Text } from '@myfinances/components/text';
import { theme } from '@myfinances/components/theme';
import { spacing } from '@myfinances/components/tokens';
import { View } from '@myfinances/components/view';

import { mobileFieldStyle } from '#components/mobile/MobileForms';
import { normalizeSearch } from '#util/institutions';

export type PickerOption = {
  value: string;
  label: string;
  detail?: string;
  icon?: ReactNode;
};

export type PickerGroup = {
  label?: string;
  icon?: ReactNode;
  options: PickerOption[];
};

// Short lists are easier to scan than to search.
const SEARCH_FROM = 9;

type OptionListProps = {
  groups: PickerGroup[];
  selected: string[];
  onSelect: (value: string) => void;
};

export function OptionList({ groups, selected, onSelect }: OptionListProps) {
  const { t } = useTranslation();
  const [search, setSearch] = useState('');
  const query = normalizeSearch(search);
  const total = groups.reduce((sum, group) => sum + group.options.length, 0);
  const shown = groups
    .map(group => ({
      ...group,
      options: group.options.filter(option =>
        normalizeSearch(`${group.label ?? ''} ${option.label}`).includes(query),
      ),
    }))
    .filter(group => group.options.length > 0);

  return (
    <View style={{ flexShrink: 0, padding: `0 ${spacing.sm}px` }}>
      {total >= SEARCH_FROM && (
        <Input
          type="search"
          aria-label={t('Buscar')}
          placeholder={t('Buscar')}
          value={search}
          onChangeValue={setSearch}
          style={{
            ...mobileFieldStyle,
            width: 'auto',
            flexShrink: 0,
            minHeight: 36,
            marginBottom: spacing.xs,
          }}
        />
      )}
      {shown.length === 0 && (
        <Text style={{ padding: spacing.md, color: theme.pageTextSubdued }}>
          <Trans>Nenhuma opção encontrada</Trans>
        </Text>
      )}
      {shown.map((group, index) => (
        <View
          key={group.label ?? index}
          role="group"
          aria-label={group.label}
          style={{ flexShrink: 0 }}
        >
          {group.label && (
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: spacing.sm,
                marginTop: spacing.sm,
                padding: spacing.sm,
                borderRadius: 8,
                backgroundColor: `color-mix(in srgb, ${theme.buttonPrimaryBackground} 14%, transparent)`,
              }}
            >
              {group.icon}
              <Text
                style={{
                  fontSize: 14,
                  fontWeight: 700,
                  color: theme.pageText,
                }}
              >
                {group.label}
              </Text>
            </View>
          )}
          {group.options.map(option => {
            const isSelected = selected.includes(option.value);
            return (
              <Button
                key={option.value}
                variant="bare"
                data-value={option.value}
                aria-pressed={isSelected}
                onPress={() => onSelect(option.value)}
                style={{
                  flexShrink: 0,
                  minHeight: 38,
                  padding: `2px ${spacing.sm}px`,
                  gap: spacing.sm,
                  justifyContent: 'flex-start',
                  textAlign: 'left',
                  borderBottom: `1px solid ${theme.tableBorder}`,
                  borderRadius: 0,
                  // Sets the options of a group apart from its name.
                  ...(group.label && { marginLeft: 28 }),
                }}
              >
                {option.icon}
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={{ fontWeight: isSelected ? 700 : 500 }}>
                    {option.label}
                  </Text>
                  {option.detail && (
                    <Text
                      style={{ fontSize: 11, color: theme.pageTextSubdued }}
                    >
                      {option.detail}
                    </Text>
                  )}
                </View>
                {isSelected && <SvgCheckmark width={16} height={16} />}
              </Button>
            );
          })}
        </View>
      ))}
    </View>
  );
}
