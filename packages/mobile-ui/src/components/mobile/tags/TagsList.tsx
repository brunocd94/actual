import { GridList, ListLayout, Virtualizer } from 'react-aria-components';
import { Trans, useTranslation } from 'react-i18next';

import { AnimatedLoading } from '@myfinances/components/icons/AnimatedLoading';
import { Text } from '@myfinances/components/text';
import { theme } from '@myfinances/components/theme';
import { View } from '@myfinances/components/view';
import type { TagEntity } from '@myfinances/core/types/models';

import { mobileNavClearance } from '#components/mobile/MobileNavTabs';

import { TagsListItem } from './TagsListItem';

type TagsListProps = {
  tags: TagEntity[];
  isLoading?: boolean;
  isFiltered?: boolean;
  onTagPress: (tag: TagEntity) => void;
  onTagDelete: (tag: TagEntity) => void;
  onTagViewTransactions: (tag: TagEntity) => void;
};

export function TagsList({
  tags,
  isLoading = false,
  isFiltered = false,
  onTagPress,
  onTagDelete,
  onTagViewTransactions,
}: TagsListProps) {
  const { t } = useTranslation();

  if (isLoading && tags.length === 0) {
    return (
      <View
        style={{
          flex: 1,
          alignItems: 'center',
          justifyContent: 'center',
          paddingTop: 100,
        }}
      >
        <AnimatedLoading style={{ width: 25, height: 25 }} />
      </View>
    );
  }

  if (tags.length === 0) {
    return (
      <View
        style={{
          flex: 1,
          alignItems: 'center',
          justifyContent: 'center',
          paddingHorizontal: 20,
        }}
      >
        <Text
          style={{
            fontSize: 16,
            color: theme.pageTextLight,
            textAlign: 'center',
          }}
        >
          {isFiltered ? (
            <Trans>No tags found.</Trans>
          ) : (
            <Trans>No tags yet.</Trans>
          )}
        </Text>
      </View>
    );
  }

  return (
    <View style={{ flex: 1 }}>
      <Virtualizer layout={ListLayout}>
        <GridList
          aria-label={t('Tags')}
          aria-busy={isLoading || undefined}
          items={tags}
          style={{
            flex: 1,
            paddingBottom: mobileNavClearance(),
            overflow: 'auto',
          }}
          dependencies={[onTagPress, onTagDelete, onTagViewTransactions]}
        >
          {tag => (
            <TagsListItem
              value={tag}
              onAction={() => onTagPress(tag)}
              onDelete={() => onTagDelete(tag)}
              onViewTransactions={() => onTagViewTransactions(tag)}
            />
          )}
        </GridList>
      </Virtualizer>
    </View>
  );
}
