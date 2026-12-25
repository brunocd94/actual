import { LEGACY_CHART_COLORS } from '@myfinances/components/color-picker';

const CHART_TOKENS = [
  'chartQual1',
  'chartQual2',
  'chartQual3',
  'chartQual4',
  'chartQual5',
  'chartQual6',
  'chartQual7',
  'chartQual8',
  'chartQual9',
];

// The color saved on a category, which may be an old chart color name.
export function getCategoryColor(value?: string | null) {
  if (value && /^#[\da-f]{6}$/i.test(value)) return value;
  return (
    LEGACY_CHART_COLORS[CHART_TOKENS.indexOf(value ?? '')] ??
    LEGACY_CHART_COLORS[0]
  );
}
