import type { PointerEvent } from 'react';

import { Button } from '@myfinances/components/button';
import { LEGACY_CHART_COLORS } from '@myfinances/components/color-picker';
import { SvgCheckmark } from '@myfinances/components/icons/v1';
import { Text } from '@myfinances/components/text';
import { View } from '@myfinances/components/view';
import type {
  CategoryEntity,
  CategoryGroupEntity,
} from '@myfinances/core/types/models';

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

type Props = {
  groups: CategoryGroupEntity[];
  categories: CategoryEntity[];
  selected?: string[];
  selectedGroups?: string[];
  onSelectCategory: (id: string) => void;
  onSelectGroup?: (id: string) => void;
  onCategoryPointerDown?: (
    event: PointerEvent<HTMLButtonElement>,
    id: string,
  ) => void;
  onCategoryPointerUp?: () => void;
};

export function CategoryFilterList({
  groups,
  categories,
  selected = [],
  selectedGroups = [],
  onSelectCategory,
  onSelectGroup,
  onCategoryPointerDown,
  onCategoryPointerUp,
}: Props) {
  return (
    <View>
      {groups.map(group => {
        const color = getCategoryColor(group.color);
        const children = categories.filter(
          category => category.group === group.id,
        );
        const isGroupSelected =
          selectedGroups.includes(group.id) &&
          !children.some(child => selected.includes(child.id));
        return (
          // A long list scrolls instead of squeezing the groups together.
          <View key={group.id} style={{ flexShrink: 0 }}>
            {onSelectGroup ? (
              <Button
                variant="bare"
                aria-pressed={isGroupSelected}
                onPress={() => onSelectGroup(group.id)}
                style={{
                  height: 36,
                  minHeight: 36,
                  gap: 10,
                  justifyContent: 'flex-start',
                  textAlign: 'left',
                }}
              >
                <CategoryDot color={color} />
                <span style={{ flex: 1, fontWeight: 600 }}>{group.name}</span>
                {isGroupSelected && <SvgCheckmark width={16} height={16} />}
              </Button>
            ) : (
              <View
                style={{
                  minHeight: 36,
                  padding: '0 8px',
                  gap: 10,
                  flexDirection: 'row',
                  alignItems: 'center',
                }}
              >
                <CategoryDot color={color} />
                <Text style={{ fontWeight: 600 }}>{group.name}</Text>
              </View>
            )}
            {children.map(child => {
              const isSelected = selected.includes(child.id);
              return (
                <Button
                  key={child.id}
                  variant="bare"
                  aria-pressed={isSelected}
                  onPress={() => onSelectCategory(child.id)}
                  onPointerDown={event =>
                    onCategoryPointerDown?.(event, child.id)
                  }
                  onPointerUp={onCategoryPointerUp}
                  onPointerCancel={onCategoryPointerUp}
                  style={{
                    height: 36,
                    minHeight: 36,
                    gap: 10,
                    paddingLeft: 28,
                    justifyContent: 'flex-start',
                    textAlign: 'left',
                  }}
                >
                  <CategoryDot color={color} />
                  <span style={{ flex: 1 }}>{child.name}</span>
                  {isSelected && <SvgCheckmark width={16} height={16} />}
                </Button>
              );
            })}
          </View>
        );
      })}
    </View>
  );
}

function CategoryDot({ color }: { color: string }) {
  return (
    <View
      aria-hidden="true"
      style={{
        width: 10,
        height: 10,
        flexShrink: 0,
        borderRadius: '50%',
        backgroundColor: color,
      }}
    />
  );
}
