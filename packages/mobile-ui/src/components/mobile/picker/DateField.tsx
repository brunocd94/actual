import { useState } from 'react';
import type { CSSProperties } from 'react';
import { Trans, useTranslation } from 'react-i18next';

import { Button } from '@myfinances/components/button';
import { SvgCalendar } from '@myfinances/components/icons/v2';
import { Text } from '@myfinances/components/text';
import { theme } from '@myfinances/components/theme';
import { spacing } from '@myfinances/components/tokens';
import { View } from '@myfinances/components/view';
import * as monthUtils from '@myfinances/core/shared/months';

import { mobileFieldStyle } from '#components/mobile/MobileForms';
import { useLocale } from '#hooks/useLocale';

import { formatDay, getCalendarDays } from './calendar';
import { PickerSheet } from './PickerSheet';

type DateFieldProps = {
  label: string;
  // 'yyyy-MM-dd', or empty.
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  style?: CSSProperties;
  id?: string;
};

export function DateField({
  label,
  value,
  onChange,
  disabled,
  style,
  id,
}: DateFieldProps) {
  const { t } = useTranslation();
  const locale = useLocale();
  const [month, setMonth] = useState<string | null>(null);
  const today = monthUtils.currentDay();

  const select = (day: string) => {
    setMonth(null);
    if (day !== value) onChange(day);
  };

  const arrows = (amount: number, text: string, name: string) => (
    <Button
      variant="bare"
      aria-label={name}
      onPress={() =>
        setMonth(current => current && monthUtils.addMonths(current, amount))
      }
      style={{ minWidth: 40, minHeight: 40, fontSize: 18 }}
    >
      {text}
    </Button>
  );

  return (
    <>
      <Button
        variant="bare"
        id={id}
        aria-label={label}
        aria-haspopup="dialog"
        data-testid="date-field"
        data-value={value}
        isDisabled={disabled}
        onPress={() => setMonth((value || today).slice(0, 7))}
        style={{
          ...mobileFieldStyle,
          flexShrink: 0,
          gap: spacing.sm,
          justifyContent: 'flex-start',
          fontWeight: 400,
          ...(disabled && { opacity: 0.6 }),
          ...style,
        }}
      >
        <SvgCalendar width={17} height={17} style={{ flexShrink: 0 }} />
        <Text>{formatDay(value) || t('dd/mm/aaaa')}</Text>
      </Button>
      {month && (
        <PickerSheet title={label} onClose={() => setMonth(null)}>
          <View style={{ flexShrink: 0, padding: `0 ${spacing.md}px` }}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              {arrows(-12, '«', t('Ano anterior'))}
              {arrows(-1, '‹', t('Previous month'))}
              <Text
                style={{
                  flex: 1,
                  textAlign: 'center',
                  fontWeight: 700,
                  color: theme.pageText,
                  textTransform: 'capitalize',
                }}
              >
                {monthUtils.format(month, 'MMMM yyyy', locale)}
              </Text>
              {arrows(1, '›', t('Next month'))}
              {arrows(12, '»', t('Próximo ano'))}
            </View>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(7, 1fr)',
                gap: 2,
                textAlign: 'center',
              }}
            >
              {/* 4 January 1970 was a Sunday. */}
              {[4, 5, 6, 7, 8, 9, 10].map(day => (
                <Text
                  key={day}
                  style={{ fontSize: 11, color: theme.pageTextSubdued }}
                >
                  {monthUtils.format(
                    `1970-01-${String(day).padStart(2, '0')}`,
                    'EEEEE',
                    locale,
                  )}
                </Text>
              ))}
              {getCalendarDays(month).map((day, index) =>
                day ? (
                  <Button
                    key={day}
                    variant={day === value ? 'primary' : 'bare'}
                    aria-label={formatDay(day)}
                    aria-pressed={day === value}
                    onPress={() => select(day)}
                    style={{
                      minHeight: 40,
                      padding: 0,
                      ...(day === today &&
                        day !== value && { fontWeight: 800 }),
                    }}
                  >
                    {Number(day.slice(8))}
                  </Button>
                ) : (
                  <span key={index} />
                ),
              )}
            </div>
            <Button
              variant="normal"
              onPress={() => select(today)}
              style={{ minHeight: 40, margin: `${spacing.sm}px 0` }}
            >
              <Trans>Hoje</Trans>
            </Button>
          </View>
        </PickerSheet>
      )}
    </>
  );
}
