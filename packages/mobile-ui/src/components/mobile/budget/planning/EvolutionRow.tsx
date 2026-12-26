import type { ReactNode } from 'react';

import { View } from '@myfinances/components/view';

const VALUE_WIDTH = 62;
export const ARROW_WIDTH = 24;

// A name, then one value for each month, between the arrows that move them.
export function EvolutionRow({
  name,
  cells,
  before,
  after,
}: {
  name: ReactNode;
  cells: ReactNode[];
  before?: ReactNode;
  after?: ReactNode;
}) {
  return (
    <View
      style={{
        width: '100%',
        flexDirection: 'row',
        alignItems: 'center',
        padding: '5px 0',
      }}
    >
      <View style={{ flex: 1, minWidth: 0, overflowWrap: 'anywhere' }}>
        {name}
      </View>
      <View style={{ width: ARROW_WIDTH }}>{before}</View>
      {cells.map((cell, index) => (
        <View
          key={index}
          style={{ width: VALUE_WIDTH, alignItems: 'flex-end' }}
        >
          {cell}
        </View>
      ))}
      <View style={{ width: ARROW_WIDTH }}>{after}</View>
    </View>
  );
}
