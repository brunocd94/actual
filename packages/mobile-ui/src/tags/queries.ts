import { send } from '@myfinances/core/platform/client/connection';
import type { TagEntity } from '@myfinances/core/types/models';
import { queryOptions } from '@tanstack/react-query';

export const tagQueries = {
  all: () => ['tags'],
  lists: () => [...tagQueries.all(), 'lists'],
  list: () =>
    queryOptions<TagEntity[]>({
      queryKey: [...tagQueries.lists()],
      queryFn: () => send('tags-get'),
      placeholderData: [],
      // Manually invalidated when tags change
      staleTime: Infinity,
    }),
};
