import { theme } from '@myfinances/components/theme';
import type { CategoryGroupEntity } from '@myfinances/core/types/models';

import { getCategoryColor } from '#util/categoryColor';

export type ExpenseSlice = {
  id: string;
  name: string;
  amount: number;
  color: string;
  children: Array<{ id: string; name: string; amount: number }>;
};

// Beyond this the ring turns into slivers, so the rest is summed up.
const MAX_SEGMENTS = 6;

export const OTHERS_ID = 'others';

// Two categories may share a color; the smaller one then takes a free one.
const SPARE_COLORS = [
  theme.chartQual1,
  theme.chartQual2,
  theme.chartQual3,
  theme.chartQual4,
  theme.chartQual5,
  theme.chartQual6,
  theme.chartQual7,
  theme.chartQual8,
  theme.chartQual9,
];

// Adds up the subcategory totals into their categories, largest first.
export function getExpenseSlices(
  totals: ReadonlyArray<{ categoryId: string; name: string; amount: number }>,
  groups: readonly CategoryGroupEntity[],
): ExpenseSlice[] {
  const slices = new Map<string, ExpenseSlice & { saved?: string | null }>();
  for (const total of totals) {
    const group = groups.find(item =>
      item.categories?.some(category => category.id === total.categoryId),
    );
    const id = group?.id ?? total.categoryId;
    const slice = slices.get(id) ?? {
      id,
      name: group?.name ?? total.name,
      amount: 0,
      color: theme.pageTextSubdued,
      saved: group ? (group.color ?? '') : null,
      children: [],
    };
    slice.amount += total.amount;
    slice.children.push({
      id: total.categoryId,
      name: total.name,
      amount: total.amount,
    });
    slices.set(id, slice);
  }

  const used = new Set<string>();
  return [...slices.values()]
    .sort((left, right) => right.amount - left.amount)
    .map(({ saved, ...slice }) => {
      // What has no category stays gray.
      if (saved == null) {
        return slice;
      }
      const own = getCategoryColor(saved);
      const color = used.has(own.toLowerCase())
        ? (SPARE_COLORS.find(spare => !used.has(spare.toLowerCase())) ?? own)
        : own;
      used.add(color.toLowerCase());
      return { ...slice, color };
    });
}

// The segments of the ring: the largest categories and the rest together.
export function getRingSegments(
  slices: readonly ExpenseSlice[],
  othersName: string,
) {
  if (slices.length <= MAX_SEGMENTS) {
    return [...slices];
  }
  const rest = slices.slice(MAX_SEGMENTS - 1);
  return [
    ...slices.slice(0, MAX_SEGMENTS - 1),
    {
      id: OTHERS_ID,
      name: othersName,
      amount: rest.reduce((sum, slice) => sum + slice.amount, 0),
      color: theme.tableBorder,
      children: [],
    },
  ];
}
