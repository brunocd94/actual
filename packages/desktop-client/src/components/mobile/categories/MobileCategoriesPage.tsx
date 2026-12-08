import { Fragment, useState } from 'react';
import {
  Modal as AriaModal,
  Dialog,
  ModalOverlay,
} from 'react-aria-components';
import { Trans, useTranslation } from 'react-i18next';

import { Button } from '@actual-app/components/button';
import {
  ColorPicker,
  DEFAULT_COLOR_SET,
} from '@actual-app/components/color-picker';
import {
  SvgAdd,
  SvgBolt,
  SvgCheveronLeft,
  SvgCoffee,
  SvgGift,
  SvgHeart,
  SvgHome,
  SvgPiggyBank,
  SvgShoppingCart,
  SvgTrash,
  SvgWallet,
} from '@actual-app/components/icons/v1';
import { Input } from '@actual-app/components/input';
import { styles } from '@actual-app/components/styles';
import { Text } from '@actual-app/components/text';
import { theme } from '@actual-app/components/theme';
import { radius, spacing } from '@actual-app/components/tokens';
import { View } from '@actual-app/components/view';
import { send } from '@actual-app/core/platform/client/connection';
import type {
  CategoryEntity,
  CategoryGroupEntity,
} from '@actual-app/core/types/models';
import { useQueryClient } from '@tanstack/react-query';

import {
  categoryQueries,
  useCreateCategoryMutation,
  useDeleteCategoryGroupMutation,
  useDeleteCategoryMutation,
  useUpdateCategoryGroupMutation,
} from '#budget';
import { MODAL_Z_INDEX } from '#components/common/Modal';
import { TagsList } from '../tags/TagsList';
import { getTagTransactionsLocationState } from '../tags/utils';
import { MOBILE_NAV_HEIGHT } from '#components/mobile/MobileNavTabs';
import { MobilePageHeader, Page } from '#components/Page';
import { useCategories } from '#hooks/useCategories';
import { useNavigate } from '#hooks/useNavigate';
import { useQuickStatus } from '#hooks/useQuickStatus';
import { useTags } from '#hooks/useTags';
import { useUndo } from '#hooks/useUndo';
import { useDeleteTagMutation } from '#tags';

type CategoryIcon = {
  id: string;
  label: string;
  Icon: typeof SvgWallet;
};

const categoryIcons: CategoryIcon[] = [
  { id: 'wallet', label: 'Wallet', Icon: SvgWallet },
  { id: 'home', label: 'House', Icon: SvgHome },
  { id: 'shopping-cart', label: 'Shopping', Icon: SvgShoppingCart },
  { id: 'coffee', label: 'Food', Icon: SvgCoffee },
  { id: 'heart', label: 'Health', Icon: SvgHeart },
  { id: 'bolt', label: 'Utilities', Icon: SvgBolt },
  { id: 'piggy-bank', label: 'Savings', Icon: SvgPiggyBank },
  { id: 'gift', label: 'Gifts', Icon: SvgGift },
];

type CategoryEditor =
  | { type: 'group'; group?: CategoryGroupEntity }
  | { type: 'subcategory'; group: CategoryGroupEntity };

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
      if (editor?.type === 'subcategory') {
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
        await send('category-group-create', {
          ...values,
          isIncome,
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
      showError(t('Não foi possível salvar a categoria'));
    }
  }

  async function removeCategory(group: CategoryGroupEntity) {
    try {
      await deleteCategoryGroup({ id: group.id });
      showSuccess(t('Categoria excluída com sucesso'));
    } catch (error) {
      console.error('Unable to delete category group:', error);
      showError(t('Não foi possível excluir a categoria'));
    }
  }

  async function removeSubcategory(category: CategoryEntity) {
    try {
      await deleteCategory({ id: category.id });
      showSuccess(t('Subcategoria excluída com sucesso'));
    } catch {
      showError(t('Não foi possível excluir a subcategoria'));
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
          leftContent={
            <Button
              variant="bare"
              aria-label={t('Back')}
              style={{ margin: 10 }}
              onPress={() => navigate(-1)}
            >
              <SvgCheveronLeft width={24} height={24} />
            </Button>
          }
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
          padding: `${spacing.md}px ${spacing.md}px ${MOBILE_NAV_HEIGHT}px`,
        }}
      >
        <View
          role="group"
          aria-label={t('Category type')}
          style={{
            alignSelf: 'center',
            width: '100%',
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
            <Text style={{ color: '#ffffff' }}>
              <Trans>No categories yet</Trans>
            </Text>
          </View>
        ) : (
          <View
            style={{
              borderRadius: radius.sheet,
              overflow: 'hidden',
              backgroundColor: theme.settingsCardBackground,
            }}
          >
            {groups.map(group => (
              <Fragment key={group.id}>
                <View
                  style={{
                    minHeight: 68,
                    flexDirection: 'row',
                    alignItems: 'center',
                    padding: `0 ${spacing.md}px`,
                    borderBottom: `1px solid ${theme.settingsCardBorder}`,
                  }}
                >
                  <Button
                    variant="bare"
                    aria-label={t('Edit category {{name}}', {
                      name: group.name,
                    })}
                    onPress={() => setEditor({ type: 'group', group })}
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
                        color: '#ffffff',
                      }}
                    >
                      {group.name}
                    </Text>
                  </Button>
                  <Button
                    variant="bare"
                    aria-label={t('Add subcategory to {{name}}', {
                      name: group.name,
                    })}
                    onPress={() => setEditor({ type: 'subcategory', group })}
                  >
                    <SvgAdd width={20} height={20} />
                  </Button>
                  <Button
                    variant="bare"
                    aria-label={t('Delete category {{name}}', {
                      name: group.name,
                    })}
                    onPress={() => void removeCategory(group)}
                    style={{
                      width: 32,
                      height: 32,
                      padding: 0,
                      backgroundColor: 'transparent',
                      color: '#ffffff',
                    }}
                  >
                    <SvgTrash width={16} height={16} />
                  </Button>
                </View>
                {group.categories?.map(category => (
                  <View
                    key={category.id}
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
                    <Text style={{ flex: 1, color: '#ffffff' }}>
                      {category.name}
                    </Text>
                    <Button
                      variant="bare"
                      aria-label={t('Delete subcategory {{name}}', {
                        name: category.name,
                      })}
                      onPress={() => void removeSubcategory(category)}
                      style={{
                        width: 32,
                        height: 32,
                        padding: 0,
                        backgroundColor: 'transparent',
                        color: '#ffffff',
                      }}
                    >
                      <SvgTrash width={16} height={16} />
                    </Button>
                  </View>
                ))}
              </Fragment>
            ))}
          </View>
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
        color: isSelected ? '#ffffff' : theme.pageTextLight,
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
  const Icon =
    categoryIcons.find(categoryIcon => categoryIcon.id === icon)?.Icon ??
    categoryIcons[0].Icon;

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
  const [name, setName] = useState(isSubcategory ? '' : (group?.name ?? ''));
  const [color, setColor] = useState(
    getCategoryColor(group?.color) ?? DEFAULT_COLOR_SET[0],
  );
  const [icon, setIcon] = useState(group?.icon ?? categoryIcons[0].id);
  const title = isSubcategory
    ? t('Add subcategory')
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
              color: '#ffffff',
            }}
          >
            {title}
          </Text>
          <Input
            aria-label={t('Category name')}
            placeholder={t('Category name')}
            value={name}
            onChange={event => setName(event.currentTarget.value)}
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
                <Text style={{ color: '#ffffff' }}>
                  <Trans>Color</Trans>
                </Text>
                <ColorPicker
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
                    flexDirection: 'row',
                    flexWrap: 'wrap',
                    gap: spacing.sm,
                  }}
                >
                  {categoryIcons.map(option => {
                    const Icon = option.Icon;
                    const selected = icon === option.id;
                    return (
                      <Button
                        key={option.id}
                        variant="bare"
                        aria-label={t(option.label)}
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
                              : '#ffffff',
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

function CategoryActionsSheet({
  group,
  onClose,
  onDelete,
  onEdit,
}: {
  group: CategoryGroupEntity;
  onClose: () => void;
  onDelete: () => void;
  onEdit: () => void;
}) {
  const { t } = useTranslation();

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
          borderRadius: `${radius.sheet}px ${radius.sheet}px 0 0`,
          backgroundColor: theme.modalBackground,
          paddingBottom: 'env(safe-area-inset-bottom)',
        }}
      >
        <Dialog
          aria-label={t('Category options for {{name}}', {
            name: group.name,
          })}
        >
          <View style={{ padding: spacing.lg, gap: spacing.sm }}>
            <Button variant="normal" onPress={onEdit}>
              <Trans>Edit category</Trans>
            </Button>
            <Button variant="normal" onPress={onDelete}>
              <SvgTrash width={14} height={14} />
              <Text>{t('Delete category {{name}}', { name: group.name })}</Text>
            </Button>
            <Button variant="bare" onPress={onClose}>
              <Trans>Cancel</Trans>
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
  return DEFAULT_COLOR_SET[legacyIndex] ?? DEFAULT_COLOR_SET[0];
}
