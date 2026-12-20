import type { CategoryEntity } from '@actual-app/core/types/models';

export function getCategoryFilterValues(
  params: URLSearchParams,
  categories: CategoryEntity[],
) {
  const selected = params.getAll('category').filter(Boolean);
  const groups = params.getAll('categoryGroup').filter(Boolean);
  const ids = new Set(selected);
  for (const category of categories) {
    if (
      groups.includes(category.group) &&
      !selected.some(id =>
        categories.some(
          item => item.id === id && item.group === category.group,
        ),
      )
    ) {
      ids.add(category.id);
    }
  }
  return { selected, groups, ids: [...ids] };
}
