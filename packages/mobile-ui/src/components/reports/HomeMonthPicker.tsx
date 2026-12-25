import { useRef, useState } from 'react';
import { Trans, useTranslation } from 'react-i18next';

import { Button } from '@myfinances/components/button';
import {
  SvgCheveronDown,
  SvgCheveronLeft,
  SvgCheveronRight,
} from '@myfinances/components/icons/v1';
import { MonthPickerPanel } from '@myfinances/components/month-picker';
import { Popover } from '@myfinances/components/popover';
import { View } from '@myfinances/components/view';
import * as monthUtils from '@myfinances/core/shared/months';

import { useLanguage, useLocale } from '#hooks/useLocale';

export function HomeMonthPicker({
  month,
  minDate,
  maxDate,
  onChange,
  onClear,
  isUnfiltered = false,
}: {
  month: string;
  minDate?: string;
  maxDate?: string;
  onChange: (month: string) => void;
  onClear?: () => void;
  isUnfiltered?: boolean;
}) {
  const { t } = useTranslation();
  const locale = useLocale();
  const language = useLanguage();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const [isOpen, setIsOpen] = useState(false);
  const monthLabel = isUnfiltered
    ? t('No month filter')
    : monthUtils.formatMonthYear(month, locale);

  const previous = monthUtils.subMonths(month, 1);
  const next = monthUtils.addMonths(month, 1);
  const arrowStyle = { width: 28, height: 36, padding: 0, flexShrink: 0 };

  return (
    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
      <Button
        variant="bare"
        aria-label={t('Mês anterior')}
        isDisabled={!!minDate && previous < monthUtils.monthFromDate(minDate)}
        onPress={() => onChange(previous)}
        style={arrowStyle}
      >
        <SvgCheveronLeft width={14} height={14} />
      </Button>
      <Button
        ref={triggerRef}
        variant="bare"
        aria-label={`${t('Select month')}: ${monthLabel}`}
        aria-expanded={isOpen}
        onPress={() => setIsOpen(!isOpen)}
        style={{
          gap: 4,
          padding: '0 4px',
          // Shrinks on narrow phones so both arrows stay on screen.
          fontSize: 'clamp(12px, calc(7.5vw - 12px), 16px)',
          fontWeight: 700,
          textTransform: isUnfiltered ? 'none' : 'capitalize',
          whiteSpace: 'nowrap',
        }}
      >
        {monthLabel}
        <SvgCheveronDown width={12} height={12} />
      </Button>
      <Button
        variant="bare"
        aria-label={t('Próximo mês')}
        isDisabled={!!maxDate && next > monthUtils.monthFromDate(maxDate)}
        onPress={() => onChange(next)}
        style={arrowStyle}
      >
        <SvgCheveronRight width={14} height={14} />
      </Button>
      <Popover
        triggerRef={triggerRef}
        placement="bottom"
        isOpen={isOpen}
        onOpenChange={setIsOpen}
      >
        {onClear && (
          <Button
            variant="bare"
            style={{ width: '100%', minHeight: 44 }}
            onPress={() => {
              setIsOpen(false);
              onClear();
            }}
          >
            <Trans>No month filter</Trans>
          </Button>
        )}
        <MonthPickerPanel
          value={month}
          minDate={minDate}
          maxDate={maxDate}
          locale={language}
          labels={{ previous: t('Previous'), next: t('Next') }}
          onSelect={nextMonth => {
            setIsOpen(false);
            onChange(nextMonth);
          }}
        />
      </Popover>
    </View>
  );
}
