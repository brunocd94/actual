import type { CategoryGroupEntity } from '@myfinances/core/types/models';

import { CategoryDot } from '#components/mobile/accounts/CategoryDot';

import type { PickerGroup } from './OptionList';

export function getCategoryPickerGroups(
  groups: CategoryGroupEntity[],
  { showHidden = false, keep }: { showHidden?: boolean; keep?: string } = {},
): PickerGroup[] {
  const isShown = (item: { id: string; hidden?: boolean }) =>
    showHidden || !item.hidden || item.id === keep;

  return groups
    .filter(
      group =>
        isShown(group) || group.categories?.some(item => item.id === keep),
    )
    .map(group => ({
      label: group.name,
      icon: <CategoryDot color={group.color} />,
      options: (group.categories ?? [])
        .filter(isShown)
        .map(category => ({ value: category.id, label: category.name })),
    }))
    .filter(group => group.options.length > 0);
}
