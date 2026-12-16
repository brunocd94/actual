import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Button } from '@actual-app/components/button';
import { SvgCheveronDown } from '@actual-app/components/icons/v1';
import { MonthPickerPanel } from '@actual-app/components/month-picker';
import { Popover } from '@actual-app/components/popover';
import * as monthUtils from '@actual-app/core/shared/months';

import { useLanguage, useLocale } from '#hooks/useLocale';

export function HomeMonthPicker({
  month,
  minDate,
  maxDate,
  onChange,
}: {
  month: string;
  minDate?: string;
  maxDate?: string;
  onChange: (month: string) => void;
}) {
  const { t } = useTranslation();
  const locale = useLocale();
  const language = useLanguage();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const [isOpen, setIsOpen] = useState(false);
  const monthLabel = monthUtils.formatMonthYear(month, locale);

  return (
    <>
      <Button
        ref={triggerRef}
        variant="bare"
        aria-label={`${t('Select month')}: ${monthLabel}`}
        aria-expanded={isOpen}
        onPress={() => setIsOpen(!isOpen)}
        style={{
          gap: 6,
          fontSize: 17,
          fontWeight: 700,
          textTransform: 'capitalize',
          whiteSpace: 'nowrap',
        }}
      >
        {monthLabel}
        <SvgCheveronDown width={12} height={12} />
      </Button>
      <Popover
        triggerRef={triggerRef}
        placement="bottom"
        isOpen={isOpen}
        onOpenChange={setIsOpen}
      >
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
    </>
  );
}
