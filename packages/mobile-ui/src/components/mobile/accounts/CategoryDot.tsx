import { View } from '@myfinances/components/view';

import { getCategoryColor } from '#util/categoryColor';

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
