import { View } from '@actual-app/components/view';

import { HomeMonthPicker } from '#components/reports/HomeMonthPicker';

export function MobileMonthPicker({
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
  return (
    <View
      style={{
        width: '100%',
        minHeight: 48,
        alignItems: 'center',
        justifyContent: 'center',
        '& > button': {
          minHeight: 48,
          padding: '0 12px',
        },
      }}
    >
      <HomeMonthPicker
        month={month}
        minDate={minDate}
        maxDate={maxDate}
        onChange={onChange}
      />
    </View>
  );
}
