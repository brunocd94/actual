import { useState } from 'react';
import type { CSSProperties } from 'react';

import { Button } from '@myfinances/components/button';
import { SvgCheveronDown } from '@myfinances/components/icons/v1';
import { Text } from '@myfinances/components/text';
import { theme } from '@myfinances/components/theme';
import { spacing } from '@myfinances/components/tokens';

import { mobileFieldStyle } from '#components/mobile/MobileForms';

import { OptionList } from './OptionList';
import type { PickerGroup } from './OptionList';
import { PickerSheet } from './PickerSheet';

type MobileSelectProps = {
  label: string;
  value: string;
  groups: PickerGroup[];
  onChange: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
  style?: CSSProperties;
  'data-testid'?: string;
};

// The app's own selection field, in place of the system one.
export function MobileSelect({
  label,
  value,
  groups,
  onChange,
  placeholder,
  disabled,
  style,
  'data-testid': testId,
}: MobileSelectProps) {
  const [isOpen, setIsOpen] = useState(false);
  const selected = groups
    .flatMap(group => group.options)
    .find(option => option.value === value);

  return (
    <>
      <Button
        variant="bare"
        aria-label={label}
        aria-haspopup="dialog"
        data-testid={testId}
        data-value={value}
        isDisabled={disabled}
        onPress={() => setIsOpen(true)}
        style={{
          ...mobileFieldStyle,
          flexShrink: 0,
          gap: spacing.sm,
          justifyContent: 'flex-start',
          textAlign: 'left',
          fontWeight: 400,
          ...(disabled && { opacity: 0.6 }),
          ...style,
        }}
      >
        {selected?.icon}
        <Text
          style={{
            flex: 1,
            minWidth: 0,
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            ...(!selected && { color: theme.formInputTextPlaceholder }),
          }}
        >
          {selected?.label ?? placeholder}
        </Text>
        <SvgCheveronDown width={16} height={16} style={{ flexShrink: 0 }} />
      </Button>
      {isOpen && (
        <PickerSheet title={label} onClose={() => setIsOpen(false)}>
          <OptionList
            groups={groups}
            selected={[value]}
            onSelect={next => {
              setIsOpen(false);
              if (next !== value) onChange(next);
            }}
          />
        </PickerSheet>
      )}
    </>
  );
}
