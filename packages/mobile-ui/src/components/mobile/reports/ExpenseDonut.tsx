import type { ReactNode } from 'react';

import { theme } from '@myfinances/components/theme';
import { View } from '@myfinances/components/view';

import type { ExpenseSlice } from './expenseSlices';

const SIZE = 200;
const STROKE = 26;
const RADIUS = (SIZE - STROKE) / 2;
const LENGTH = 2 * Math.PI * RADIUS;
const GAP = 2;

// The share of each category, with what is selected written in the middle.
export function ExpenseDonut({
  segments,
  selectedId,
  onSelect,
  children,
}: {
  segments: readonly ExpenseSlice[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  children: ReactNode;
}) {
  const total = segments.reduce((sum, segment) => sum + segment.amount, 0);
  const sizes = segments.map(segment => (segment.amount / total) * LENGTH);
  const hasSelection = segments.some(segment => segment.id === selectedId);

  return (
    <View style={{ width: SIZE, height: SIZE, alignSelf: 'center' }}>
      <svg
        data-testid="expense-donut"
        aria-hidden="true"
        viewBox={`0 0 ${SIZE} ${SIZE}`}
        width={SIZE}
        height={SIZE}
        style={{ transform: 'rotate(-90deg)' }}
      >
        {segments.map((segment, index) => (
          <circle
            key={segment.id}
            cx={SIZE / 2}
            cy={SIZE / 2}
            r={RADIUS}
            fill="none"
            stroke={segment.color}
            strokeWidth={STROKE}
            strokeDasharray={`${Math.max(
              1,
              sizes[index] - (segments.length > 1 ? GAP : 0),
            )} ${LENGTH}`}
            strokeDashoffset={
              -sizes.slice(0, index).reduce((sum, size) => sum + size, 0)
            }
            opacity={hasSelection && segment.id !== selectedId ? 0.35 : 1}
            onClick={() => onSelect(segment.id)}
          />
        ))}
      </svg>
      <View
        style={{
          position: 'absolute',
          inset: STROKE,
          alignItems: 'center',
          justifyContent: 'center',
          textAlign: 'center',
          gap: 2,
          color: theme.pageText,
          pointerEvents: 'none',
        }}
      >
        {children}
      </View>
    </View>
  );
}
