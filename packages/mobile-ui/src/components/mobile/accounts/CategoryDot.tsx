import { LEGACY_CHART_COLORS } from '@myfinances/components/color-picker';
import { View } from '@myfinances/components/view';

function getCategoryColor(value?: string | null) {
  if (value && /^#[\da-f]{6}$/i.test(value)) return value;
  const index = [
    'chartQual1',
    'chartQual2',
    'chartQual3',
    'chartQual4',
    'chartQual5',
    'chartQual6',
    'chartQual7',
    'chartQual8',
    'chartQual9',
  ].indexOf(value ?? '');
  return LEGACY_CHART_COLORS[index] ?? LEGACY_CHART_COLORS[0];
}

export function CategoryDot({ color }: { color?: string | null }) {
  return (
    <View
      aria-hidden="true"
      style={{
        width: 10,
        height: 10,
        flexShrink: 0,
        borderRadius: '50%',
        backgroundColor: getCategoryColor(color),
      }}
    />
  );
}
