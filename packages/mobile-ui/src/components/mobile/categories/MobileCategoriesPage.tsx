import { Fragment, useState } from 'react';
import type { ReactNode } from 'react';
import {
  Modal as AriaModal,
  Dialog,
  ModalOverlay,
} from 'react-aria-components';
import { Trans, useTranslation } from 'react-i18next';

import { css } from '@emotion/css';
import { Button } from '@myfinances/components/button';
import {
  ColorPicker,
  LEGACY_CHART_COLORS,
} from '@myfinances/components/color-picker';
import { SvgAdd, SvgTrash } from '@myfinances/components/icons/v1';
import { styles } from '@myfinances/components/styles';
import { Text } from '@myfinances/components/text';
import { theme } from '@myfinances/components/theme';
import { radius, spacing } from '@myfinances/components/tokens';
import { View } from '@myfinances/components/view';
import { send } from '@myfinances/core/platform/client/connection';
import type {
  CategoryEntity,
  CategoryGroupEntity,
} from '@myfinances/core/types/models';
import { useQueryClient } from '@tanstack/react-query';

import {
  categoryQueries,
  useCreateCategoryMutation,
  useDeleteCategoryGroupMutation,
  useDeleteCategoryMutation,
  useMoveCategoryGroupMutation,
  useMoveCategoryMutation,
  useUpdateCategoryGroupMutation,
  useUpdateCategoryMutation,
} from '#budget';
import { MODAL_Z_INDEX } from '#components/common/Modal';
import {
  getCategoryIcon,
  getCategoryIcons,
} from '#components/mobile/categories/categoryIcons';
import { MobileBackButton } from '#components/mobile/MobileBackButton';
import { FieldLabel, InputField } from '#components/mobile/MobileForms';
import { mobileNavClearance } from '#components/mobile/MobileNavTabs';
import { TagsList } from '#components/mobile/tags/TagsList';
import { getTagTransactionsLocationState } from '#components/mobile/tags/utils';
import { MobilePageHeader, Page } from '#components/Page';
import { useCategories } from '#hooks/useCategories';
import { useHoldToReorder } from '#hooks/useHoldToReorder';
import { useNavigate } from '#hooks/useNavigate';
import { useQuickStatus } from '#hooks/useQuickStatus';
import { useTags } from '#hooks/useTags';
import { useUndo } from '#hooks/useUndo';
import { useDeleteTagMutation } from '#tags';

type CategoryEditor =
  | { type: 'group'; group?: CategoryGroupEntity }
  | {
      type: 'subcategory';
      group: CategoryGroupEntity;
      // Set when an existing subcategory is renamed.
      category?: CategoryEntity;
    };

type CategoryTabId = 'expenses' | 'incomes' | 'tags';

export function MobileCategoriesPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { data: { grouped = [] } = {} } = useCategories();
  const { data: tags = [], isPlaceholderData, isPending } = useTags();
  const { mutateAsync: deleteTag } = useDeleteTagMutation();
  const { showUndoNotification } = useUndo();
  const { showSuccess, showError } = useQuickStatus();
  const [selectedTab, setSelectedTab] = useState<CategoryTabId>('expenses');
  const isIncome = selectedTab === 'incomes';
  const [editor, setEditor] = useState<CategoryEditor | null>(null);
  const [errorMessage, setErrorMessage] = useState('');
  const queryClient = useQueryClient();
  const { mutateAsync: createCategory } = useCreateCategoryMutation();
  const { mutateAsync: updateCategoryGroup } = useUpdateCategoryGroupMutation();
  const { mutateAsync: updateCategory } = useUpdateCategoryMutation();
  const { mutateAsync: deleteCategoryGroup } = useDeleteCategoryGroupMutation();
  const { mutateAsync: deleteCategory } = useDeleteCategoryMutation();

  const groups =
    selectedTab === 'tags'
      ? []
      : grouped.filter(group => Boolean(group.is_income) === isIncome);

  async function saveCategory(values: {
    name: string;
    color: string;
    icon: string;
  }) {
    try {
      if (editor?.type === 'subcategory' && editor.category) {
        await updateCategory({
          category: { ...editor.category, name: values.name },
        });
      } else if (editor?.type === 'subcategory') {
        await createCategory({
          name: values.name,
          groupId: editor.group.id,
          isIncome,
          isHidden: false,
        });
      } else if (editor?.group) {
        await updateCategoryGroup({
          group: {
            ...editor.group,
            name: values.name,
            color: values.color,
            icon: values.icon,
          },
        });
      } else {
        const groupId = await send('category-group-create', {
          ...values,
          isIncome,
        });
        await createCategory({
          name: values.name,
          groupId,
          isIncome,
          isHidden: false,
        });
        await queryClient.invalidateQueries({
          queryKey: categoryQueries.all(),
        });
      }

      setErrorMessage('');
      setEditor(null);
      showSuccess(t('Categoria criada ou atualizada com sucesso'));
    } catch (error) {
      console.error('Unable to save category:', error);
      setErrorMessage(t('Could not save category changes. Please try again.'));
      showError(t('Não foi possível salvar a categoria'), {
        expected: t('a categoria ser gravada com o que você informou.'),
        error,
      });
    }
  }

  async function removeCategory(group: CategoryGroupEntity) {
    try {
      await deleteCategoryGroup({ id: group.id });
      showSuccess(t('Categoria excluída com sucesso'));
    } catch (error) {
      console.error('Unable to delete category group:', error);
      showError(t('Não foi possível excluir a categoria'), {
        expected: t('a categoria e as subcategorias serem excluídas.'),
        error,
      });
    }
  }

  async function removeSubcategory(category: CategoryEntity) {
    try {
      await deleteCategory({ id: category.id });
      showSuccess(t('Subcategoria excluída com sucesso'));
    } catch (error) {
      console.error('Unable to delete subcategory:', error);
      showError(t('Não foi possível excluir a subcategoria'), {
        expected: t('a subcategoria ser excluída.'),
        error,
      });
    }
  }

  function closeEditor() {
    setEditor(null);
    setErrorMessage('');
  }

  async function removeTag(tag: { id: string; tag: string }) {
    try {
      await deleteTag({ id: tag.id });
      showUndoNotification({
        message: t('Tag "{{name}}" deleted', { name: `#${tag.tag}` }),
      });
    } catch {
      return;
    }
  }

  return (
    <Page
      header={
        <MobilePageHeader
          title={t('Categories')}
          leftContent={<MobileBackButton onPress={() => navigate(-1)} />}
          rightContent={
            <Button
              variant="bare"
              aria-label={
                selectedTab === 'tags'
                  ? t('Add new tag')
                  : t('Add new category')
              }
              onPress={() =>
                selectedTab === 'tags'
                  ? void navigate('/tags/new')
                  : setEditor({ type: 'group' })
              }
              style={{ margin: 10 }}
            >
              <SvgAdd width={22} height={22} />
            </Button>
          }
        />
      }
      padding={0}
    >
      <View
        style={{
          flex: 1,
          minHeight: 0,
          overflowY: 'auto',
          padding: `${spacing.md}px ${spacing.md}px ${mobileNavClearance()}`,
        }}
      >
        <View
          role="group"
          aria-label={t('Category type')}
          style={{
            alignSelf: 'center',
            width: '100%',
            flexShrink: 0,
            flexDirection: 'row',
            padding: 4,
            marginBottom: spacing.md,
            borderRadius: radius.pill,
            backgroundColor: theme.settingsCardBackground,
          }}
        >
          <CategoryTab
            isSelected={selectedTab === 'expenses'}
            label={t('Expenses')}
            onPress={() => setSelectedTab('expenses')}
          />
          <CategoryTab
            isSelected={selectedTab === 'incomes'}
            label={t('Incomes')}
            onPress={() => setSelectedTab('incomes')}
          />
          <CategoryTab
            isSelected={selectedTab === 'tags'}
            label={t('Tags')}
            onPress={() => setSelectedTab('tags')}
          />
        </View>

        {selectedTab === 'tags' ? (
          <TagsList
            tags={tags}
            isLoading={isPending || isPlaceholderData}
            onTagPress={tag => void navigate(`/tags/${tag.id}`)}
            onTagDelete={tag => void removeTag(tag)}
            onTagViewTransactions={tag =>
              void navigate('/accounts', {
                state: getTagTransactionsLocationState(tag.tag),
              })
            }
          />
        ) : errorMessage ? (
          <Text role="alert" style={{ color: theme.errorText }}>
            {errorMessage}
          </Text>
        ) : groups.length === 0 ? (
          <View
            style={{
              flex: 1,
              minHeight: 180,
              alignItems: 'center',
              justifyContent: 'center',
              color: theme.pageTextLight,
            }}
          >
            <Text style={{ color: theme.mobileContentText }}>
              <Trans>No categories yet</Trans>
            </Text>
          </View>
        ) : (
          <CategoryList
            groups={groups}
            renderGroup={(group, handleProps, subcategories) => (
              <Fragment>
                <View
                  style={{
                    minHeight: 68,
                    flexDirection: 'row',
                    alignItems: 'center',
                    padding: `0 ${spacing.md}px`,
                    borderBottom: `1px solid ${theme.settingsCardBorder}`,
                  }}
                >
                  <div
                    {...getDomProps(handleProps)}
                    style={{ ...handleProps.style, flex: 1, display: 'flex' }}
                  >
                    <Button
                      variant="bare"
                      aria-label={t('Edit category {{name}}', {
                        name: group.name,
                      })}
                      onPress={() => {
                        if (!handleProps.consumeDrag()) {
                          setEditor({ type: 'group', group });
                        }
                      }}
                      style={{
                        flex: 1,
                        justifyContent: 'flex-start',
                        gap: spacing.sm,
                        padding: 0,
                      }}
                    >
                      <CategoryIconView
                        color={getCategoryColor(group.color)}
                        icon={group.icon}
                      />
                      <Text
                        style={{
                          ...styles.mediumText,
                          fontWeight: 600,
                          color: theme.mobileContentText,
                        }}
                      >
                        {group.name}
                      </Text>
                    </Button>
                  </div>
                  <Button
                    variant="bare"
                    aria-label={t('Add subcategory to {{name}}', {
                      name: group.name,
                    })}
                    onPress={() => setEditor({ type: 'subcategory', group })}
                    style={{ width: 44, height: 44, padding: 0 }}
                  >
                    <SvgAdd width={24} height={24} />
                  </Button>
                  <Button
                    variant="bare"
                    aria-label={t('Delete category {{name}}', {
                      name: group.name,
                    })}
                    onPress={() => void removeCategory(group)}
                    style={{
                      width: 44,
                      height: 44,
                      padding: 0,
                      backgroundColor: 'transparent',
                      color: theme.mobileContentText,
                    }}
                  >
                    <SvgTrash width={22} height={22} />
                  </Button>
                </View>
                {subcategories}
              </Fragment>
            )}
            renderCategory={(group, category, handleProps) => (
              <View
                style={{
                  minHeight: 52,
                  flexDirection: 'row',
                  alignItems: 'center',
                  paddingLeft: 52,
                  paddingRight: spacing.md,
                  gap: spacing.sm,
                  borderBottom: `1px solid ${theme.settingsCardBorder}`,
                }}
              >
                <View
                  style={{
                    width: 8,
                    height: 8,
                    borderRadius: radius.pill,
                    backgroundColor: getCategoryColor(group.color),
                  }}
                />
                {/* Held by the name, so a drag can't end on the trash. */}
                <div
                  {...getDomProps(handleProps)}
                  style={{
                    ...handleProps.style,
                    flex: 1,
                    alignSelf: 'stretch',
                    display: 'flex',
                    alignItems: 'center',
                  }}
                >
                  <Button
                    variant="bare"
                    aria-label={t('Edit subcategory {{name}}', {
                      name: category.name,
                    })}
                    onPress={() => {
                      if (!handleProps.consumeDrag()) {
                        setEditor({ type: 'subcategory', group, category });
                      }
                    }}
                    style={{
                      flex: 1,
                      alignSelf: 'stretch',
                      justifyContent: 'flex-start',
                      padding: 0,
                    }}
                  >
                    <Text style={{ color: theme.mobileContentText }}>
                      {category.name}
                    </Text>
                  </Button>
                </div>
                <Button
                  variant="bare"
                  aria-label={t('Delete subcategory {{name}}', {
                    name: category.name,
                  })}
                  onPress={() => void removeSubcategory(category)}
                  style={{
                    width: 44,
                    height: 44,
                    padding: 0,
                    backgroundColor: 'transparent',
                    color: theme.mobileContentText,
                  }}
                >
                  <SvgTrash width={22} height={22} />
                </Button>
              </View>
            )}
          />
        )}
      </View>

      {editor && (
        <CategoryEditorSheet
          editor={editor}
          onClose={closeEditor}
          onSave={saveCategory}
        />
      )}
    </Page>
  );
}

type HandleProps = ReturnType<
  ReturnType<typeof useHoldToReorder>['getHandleProps']
> & { consumeDrag: () => boolean };

// What goes on the element itself; `consumeDrag` is only for the press handler.
function getDomProps(handleProps: HandleProps) {
  const domProps: Partial<HandleProps> = { ...handleProps };
  delete domProps.consumeDrag;
  return domProps;
}

type CategoryListProps = {
  groups: CategoryGroupEntity[];
  renderGroup: (
    group: CategoryGroupEntity,
    handleProps: HandleProps,
    subcategories: ReactNode,
  ) => ReactNode;
  renderCategory: (
    group: CategoryGroupEntity,
    category: CategoryEntity,
    handleProps: HandleProps,
  ) => ReactNode;
};

// Groups are reordered among themselves, and subcategories within their group.
// The order set here is the one offered when registering a transaction.
function CategoryList({
  groups,
  renderGroup,
  renderCategory,
}: CategoryListProps) {
  const { mutate: moveGroup } = useMoveCategoryGroupMutation();
  const { ids, listRef, getItemProps, getHandleProps, consumeDrag } =
    useHoldToReorder(
      groups.map(group => group.id),
      (id, targetId) => moveGroup({ id, targetId }),
    );

  return (
    <div
      ref={listRef}
      className={css({
        flexShrink: 0,
        borderRadius: radius.sheet,
        overflow: 'hidden',
        backgroundColor: theme.settingsCardBackground,
      })}
    >
      {ids.map(id => {
        const group = groups.find(item => item.id === id);
        if (!group) return null;
        const item = getItemProps(id);
        return (
          <div
            key={id}
            {...item}
            style={{
              ...item.style,
              backgroundColor: theme.settingsCardBackground,
            }}
          >
            {renderGroup(
              group,
              { ...getHandleProps(id), consumeDrag },
              <SubcategoryList group={group} renderCategory={renderCategory} />,
            )}
          </div>
        );
      })}
    </div>
  );
}

function SubcategoryList({
  group,
  renderCategory,
}: {
  group: CategoryGroupEntity;
  renderCategory: CategoryListProps['renderCategory'];
}) {
  const { mutate: moveCategory } = useMoveCategoryMutation();
  const categories = group.categories ?? [];
  const { ids, listRef, getItemProps, getHandleProps, consumeDrag } =
    useHoldToReorder(
      categories.map(category => category.id),
      (id, targetId) => moveCategory({ id, groupId: group.id, targetId }),
    );

  return (
    <div ref={listRef}>
      {ids.map(id => {
        const category = categories.find(item => item.id === id);
        if (!category) return null;
        const item = getItemProps(id);
        return (
          <div
            key={id}
            {...item}
            style={{
              ...item.style,
              backgroundColor: theme.settingsCardBackground,
            }}
          >
            {renderCategory(group, category, {
              ...getHandleProps(id),
              consumeDrag,
            })}
          </div>
        );
      })}
    </div>
  );
}

// Names start with a capital, whatever the keyboard does.
function capitalizeFirst(text: string) {
  return text.charAt(0).toLocaleUpperCase() + text.slice(1);
}

function CategoryTab({
  isSelected,
  label,
  onPress,
}: {
  isSelected: boolean;
  label: string;
  onPress: () => void;
}) {
  return (
    <Button
      variant="bare"
      aria-pressed={isSelected}
      onPress={onPress}
      style={{
        flex: 1,
        minWidth: 0,
        minHeight: 40,
        borderRadius: radius.pill,
        color: isSelected ? theme.mobileContentText : theme.pageTextLight,
        backgroundColor: isSelected
          ? theme.buttonPrimaryBackground
          : 'transparent',
        fontWeight: isSelected ? 700 : 500,
        transition: 'all 180ms cubic-bezier(0.22, 1, 0.36, 1)',
      }}
    >
      {label}
    </Button>
  );
}

function CategoryIconView({
  icon,
  color,
}: {
  icon?: string | null;
  color: string;
}) {
  const Icon = getCategoryIcon(icon);

  return (
    <View
      style={{
        width: 42,
        height: 42,
        flexShrink: 0,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: radius.pill,
        backgroundColor: color,
        color: theme.mobileHeaderText,
      }}
    >
      <Icon width={20} height={20} />
    </View>
  );
}

function CategoryEditorSheet({
  editor,
  onClose,
  onSave,
}: {
  editor: CategoryEditor;
  onClose: () => void;
  onSave: (values: { name: string; color: string; icon: string }) => void;
}) {
  const { t } = useTranslation();
  const group = editor.group;
  const isSubcategory = editor.type === 'subcategory';
  const category = editor.type === 'subcategory' ? editor.category : undefined;
  const [name, setName] = useState(
    isSubcategory ? (category?.name ?? '') : (group?.name ?? ''),
  );
  const [color, setColor] = useState(
    getCategoryColor(group?.color) ?? LEGACY_CHART_COLORS[0],
  );
  const [icon, setIcon] = useState(group?.icon ?? 'wallet');
  const title = isSubcategory
    ? category
      ? t('Edit subcategory')
      : t('Add subcategory')
    : group
      ? t('Edit category')
      : t('Create new category');

  return (
    <ModalOverlay
      isOpen
      isDismissable
      onOpenChange={isOpen => {
        if (!isOpen) onClose();
      }}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: MODAL_Z_INDEX,
        display: 'flex',
        alignItems: 'flex-end',
        backgroundColor: theme.overlayBackground,
      }}
    >
      <AriaModal
        style={{
          width: '100%',
          maxHeight: '90dvh',
          overflowY: 'auto',
          borderRadius: `${radius.sheet}px ${radius.sheet}px 0 0`,
          backgroundColor: theme.modalBackground,
          paddingBottom: 'env(safe-area-inset-bottom)',
        }}
      >
        <Dialog
          aria-label={title}
          style={{
            outline: 'none',
            padding: `${spacing.lg}px ${spacing.lg}px ${spacing.xl}px`,
          }}
        >
          <View
            style={{
              width: 36,
              height: 4,
              margin: `0 auto ${spacing.lg}px`,
              borderRadius: radius.pill,
              backgroundColor: theme.modalBorder,
            }}
          />
          <Text
            style={{
              ...styles.largeText,
              display: 'block',
              marginBottom: spacing.lg,
              color: theme.mobileContentText,
            }}
          >
            {title}
          </Text>
          <FieldLabel
            title={isSubcategory ? t('Subcategory name') : t('Category name')}
            flush
          />
          <InputField
            aria-label={
              isSubcategory ? t('Subcategory name') : t('Category name')
            }
            placeholder={
              isSubcategory ? t('Subcategory name') : t('Category name')
            }
            value={name}
            onChange={event =>
              setName(capitalizeFirst(event.currentTarget.value))
            }
            autoCapitalize="sentences"
            autoFocus
          />
          {!isSubcategory && (
            <>
              <View
                style={{
                  minHeight: 72,
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  borderBottom: `1px solid ${theme.tableBorder}`,
                }}
              >
                <Text style={{ color: theme.mobileContentText }}>
                  <Trans>Color</Trans>
                </Text>
                <ColorPicker
                  recentLabel={t('Recentes')}
                  saveLabel={t('Save')}
                  cancelLabel={t('Cancel')}
                  colorLabel={t('Category color')}
                  value={color}
                  onChange={nextColor => setColor(nextColor.toString('hex'))}
                >
                  <Button
                    variant="bare"
                    aria-label={t('Category color')}
                    style={{ gap: spacing.xs }}
                  >
                    <View
                      style={{
                        width: 32,
                        height: 32,
                        borderRadius: radius.pill,
                        backgroundColor: color,
                      }}
                    />
                    <Trans>Other colors</Trans>
                  </Button>
                </ColorPicker>
              </View>
              <View
                style={{
                  minHeight: 84,
                  gap: spacing.sm,
                  justifyContent: 'center',
                  borderBottom: `1px solid ${theme.tableBorder}`,
                }}
              >
                <Text>
                  <Trans>Icon</Trans>
                </Text>
                <View
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(6, 42px)',
                    justifyContent: 'space-between',
                    gap: spacing.sm,
                    // Scrolls by itself, so Save stays in reach.
                    maxHeight: 200,
                    overflowY: 'auto',
                  }}
                >
                  {getCategoryIcons(t).map(option => {
                    const Icon = option.Icon;
                    const selected = icon === option.id;
                    return (
                      <Button
                        key={option.id}
                        variant="bare"
                        aria-label={option.label}
                        aria-pressed={selected}
                        onPress={() => setIcon(option.id)}
                        style={{
                          width: 42,
                          height: 42,
                          borderRadius: radius.pill,
                          backgroundColor: selected
                            ? theme.buttonPrimaryBackground
                            : theme.settingsCardBackground,
                          color: selected
                            ? theme.buttonPrimaryText
                            : theme.mobileContentText,
                        }}
                      >
                        <Icon width={20} height={20} />
                      </Button>
                    );
                  })}
                </View>
              </View>
            </>
          )}
          {isSubcategory && (
            <Text
              style={{
                display: 'block',
                marginTop: spacing.sm,
                color: theme.pageTextLight,
              }}
            >
              <Trans>
                This subcategory inherits its category's color and icon.
              </Trans>
            </Text>
          )}
          <View
            style={{
              flexDirection: 'row',
              justifyContent: 'center',
              marginTop: spacing.xl,
            }}
          >
            <Button
              variant="primary"
              aria-label={t('Save')}
              style={{
                width: 64,
                height: 64,
                borderRadius: radius.pill,
                justifyContent: 'center',
                alignItems: 'center',
              }}
              isDisabled={!name.trim()}
              onPress={() =>
                onSave({
                  name: name.trim(),
                  color,
                  icon,
                })
              }
            >
              <SvgAdd width={26} height={26} />
            </Button>
          </View>
        </Dialog>
      </AriaModal>
    </ModalOverlay>
  );
}

function getCategoryColor(value?: string | null) {
  if (value && /^#[\da-f]{6}$/i.test(value)) {
    return value;
  }
  const legacyIndex = [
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
  return LEGACY_CHART_COLORS[legacyIndex] ?? LEGACY_CHART_COLORS[0];
}
