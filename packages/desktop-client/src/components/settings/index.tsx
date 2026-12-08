import { Fragment, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import { Navigate, Outlet } from 'react-router';

import { Button } from '@actual-app/components/button';
import {
  ColorPicker,
  DEFAULT_COLOR_SET,
} from '@actual-app/components/color-picker';
import { useResponsive } from '@actual-app/components/hooks/useResponsive';
import { SvgDelete } from '@actual-app/components/icons/v0';
import {
  SvgAdd,
  SvgBolt,
  SvgCoffee,
  SvgGift,
  SvgHeart,
  SvgHome,
  SvgPiggyBank,
  SvgShoppingCart,
  SvgWallet,
} from '@actual-app/components/icons/v1';
import { Input } from '@actual-app/components/input';
import { styles } from '@actual-app/components/styles';
import { Text } from '@actual-app/components/text';
import { theme } from '@actual-app/components/theme';
import { spacing } from '@actual-app/components/tokens';
import { View } from '@actual-app/components/view';
import { listen, send } from '@actual-app/core/platform/client/connection';
import { isElectron } from '@actual-app/core/shared/environment';
import { getNormalisedString } from '@actual-app/core/shared/normalisation';
import type {
  CategoryEntity,
  CategoryGroupEntity,
} from '@actual-app/core/types/models';
import { useQueryClient } from '@tanstack/react-query';

import { getLatestAppVersion } from '#app/appSlice';
import {
  categoryQueries,
  useDeleteCategoryGroupMutation,
  useDeleteCategoryMutation,
  useUpdateCategoryGroupMutation,
} from '#budget';
import { closeBudget } from '#budgetfiles/budgetfilesSlice';
import { EmptyMessage } from '#components/common/EmptyMessage';
import { Link } from '#components/common/Link';
import { ManagePage } from '#components/common/ManagePage';
import { Search } from '#components/common/Search';
import { Checkbox, FormField, FormLabel } from '#components/forms';
import { MOBILE_NAV_HEIGHT } from '#components/mobile/MobileNavTabs';
import { MobilePageHeader, Page } from '#components/Page';
import { useServerURL, useServerVersion } from '#components/ServerContext';
import { Cell, Row, TableHeader } from '#components/table';
import { useAppLockStatus } from '#hooks/useAppLockStatus';
import { useCategories } from '#hooks/useCategories';
import { useGlobalPref } from '#hooks/useGlobalPref';
import { useMetadataPref } from '#hooks/useMetadataPref';
import { useSyncedPref } from '#hooks/useSyncedPref';
import { loadPrefs, saveSyncedPrefs } from '#prefs/prefsSlice';
import { useDispatch, useSelector } from '#redux';

import { ApiKeys } from './ApiKeys';
import { AppLockSettings } from './AppLockSettings';
import { AuthSettings } from './AuthSettings';
import { Backups } from './Backups';
import { BudgetTypeSettings } from './BudgetTypeSettings';
import { EncryptionSettings } from './Encryption';
import { ExportBudget } from './Export';
import { FormatSettings } from './Format';
import { GoogleDriveBackupSettings } from './GoogleDriveBackup';
import { LanguageSettings } from './LanguageSettings';
import { SettingsBackButton } from './SettingsBackButton';
import { SettingsGroup } from './SettingsGroup';
import { SettingsNav } from './SettingsNav';
import { SettingsPageTitle } from './SettingsPageTitle';
import { SettingsRow } from './SettingsRow';
import { SidebarSettings } from './SidebarSettings';
import { ThemeSettings } from './Themes';

function About() {
  const { t } = useTranslation();
  const serverURL = useServerURL();
  const version = useServerVersion();
  const versionInfo = useSelector(state => state.app.versionInfo);
  const dispatch = useDispatch();
  const [notifyWhenUpdateIsAvailable, setNotifyWhenUpdateIsAvailablePref] =
    useGlobalPref('notifyWhenUpdateIsAvailable', () => {
      void dispatch(getLatestAppVersion());
    });
  const [showNewsFeed, setShowNewsFeedPref] = useGlobalPref('showNewsFeed');
  const isNewsFeedEnabled = Boolean(showNewsFeed);

  return (
    <SettingsGroup
      title={t('About')}
      description={
        <Trans>
          <span>Actual</span> is a super fast privacy-focused app for managing
          your finances.
        </Trans>
      }
    >
      <SettingsRow
        title={t('Client version')}
        control={
          <Text data-vrt-mask style={styles.tnum}>
            {`v${window.Actual?.ACTUAL_VERSION}`}
          </Text>
        }
      />
      {serverURL && (
        <SettingsRow
          title={t('Server version')}
          control={
            <Text data-vrt-mask style={styles.tnum}>
              {version}
            </Text>
          }
        />
      )}
      <SettingsRow
        title={t('Updates')}
        description={
          notifyWhenUpdateIsAvailable &&
          (versionInfo?.isOutdated ? (
            <Trans>
              New version available:{' '}
              {{
                latestVersion: versionInfo.latestVersion,
              }}
            </Trans>
          ) : (
            <Text style={{ color: theme.noticeText, fontWeight: 600 }}>
              <Trans>You're up to date!</Trans>
            </Text>
          ))
        }
        control={
          <View style={{ flexDirection: 'row', gap: spacing.md }}>
            {isNewsFeedEnabled && (
              <Link variant="internal" to="/notifications">
                <Trans>Notifications</Trans>
              </Link>
            )}
          </View>
        }
      />
      <SettingsRow
        htmlFor="settings-notifyWhenUpdateIsAvailable"
        title={t('Update notifications')}
        description={t('Display a notification when updates are available.')}
        control={
          <Checkbox
            id="settings-notifyWhenUpdateIsAvailable"
            checked={notifyWhenUpdateIsAvailable}
            onChange={e =>
              setNotifyWhenUpdateIsAvailablePref(e.currentTarget.checked)
            }
            style={{ marginRight: 0 }}
          />
        }
      />
      <SettingsRow
        htmlFor="settings-showNewsFeed"
        title={t('In-app notifications')}
        description={t('Show release notes and announcements in the app.')}
        control={
          <Checkbox
            id="settings-showNewsFeed"
            checked={showNewsFeed}
            onChange={e => setShowNewsFeedPref(e.currentTarget.checked)}
            style={{ marginRight: 0 }}
          />
        }
      />
    </SettingsGroup>
  );
}

type SettingsSectionsProps = {
  title: string;
  children: ReactNode;
};

function SettingsSections({ title, children }: SettingsSectionsProps) {
  const { isNarrowWidth } = useResponsive();

  const sections = (
    <View
      data-testid="settings"
      style={{
        marginTop: isNarrowWidth ? 10 : 0,
        flexShrink: 0,
        maxWidth: 640,
        width: '100%',
        gap: spacing.xl,
        paddingBottom: MOBILE_NAV_HEIGHT,
      }}
    >
      {children}
    </View>
  );

  if (!isNarrowWidth) {
    return (
      <View style={{ flexShrink: 0, gap: spacing.lg }}>
        <SettingsPageTitle>{title}</SettingsPageTitle>
        {sections}
      </View>
    );
  }

  return (
    <Page
      header={
        <MobilePageHeader title={title} leftContent={<SettingsBackButton />} />
      }
    >
      {sections}
    </Page>
  );
}

const categoryColors = [
  'chartQual1',
  'chartQual2',
  'chartQual3',
  'chartQual4',
  'chartQual5',
  'chartQual6',
  'chartQual7',
  'chartQual8',
  'chartQual9',
] as const;

const defaultCategoryColor = DEFAULT_COLOR_SET[0];

const categoryIcons = [
  { id: 'wallet', label: 'Wallet', Icon: SvgWallet },
  { id: 'home', label: 'House', Icon: SvgHome },
  { id: 'shopping-cart', label: 'Shopping', Icon: SvgShoppingCart },
  { id: 'coffee', label: 'Food', Icon: SvgCoffee },
  { id: 'heart', label: 'Health', Icon: SvgHeart },
  { id: 'bolt', label: 'Utilities', Icon: SvgBolt },
  { id: 'piggy-bank', label: 'Savings', Icon: SvgPiggyBank },
  { id: 'gift', label: 'Gifts', Icon: SvgGift },
] as const;

type CategoryIcon = (typeof categoryIcons)[number]['id'];

function isCategoryIcon(value: string): value is CategoryIcon {
  return categoryIcons.some(icon => icon.id === value);
}

function getCategoryColor(value?: string | null): string {
  if (value && /^#[\da-f]{6}$/i.test(value)) {
    return value;
  }

  const legacyColorIndex = categoryColors.findIndex(color => color === value);
  return DEFAULT_COLOR_SET[legacyColorIndex] ?? defaultCategoryColor;
}

function getCategoryIcon(value?: string | null) {
  return categoryIcons.find(icon => icon.id === value) ?? categoryIcons[0];
}

function CategoryGroupIcon({
  color,
  icon,
}: {
  color?: string | null;
  icon?: string | null;
}) {
  const Icon = getCategoryIcon(icon).Icon;
  return (
    <Icon width={18} height={18} style={{ color: getCategoryColor(color) }} />
  );
}

type NewCategoryGroupFormProps = {
  onCreate: (values: {
    name: string;
    isIncome: boolean;
    color: string;
    icon: CategoryIcon;
  }) => Promise<boolean>;
  onClose: () => void;
};

function NewCategoryGroupForm({
  onCreate,
  onClose,
}: NewCategoryGroupFormProps) {
  const { t } = useTranslation();
  const [name, setName] = useState('');
  const [isIncome, setIsIncome] = useState(false);
  const [color, setColor] = useState(defaultCategoryColor);
  const [icon, setIcon] = useState<CategoryIcon>(categoryIcons[0].id);

  async function handleCreate() {
    const trimmedName = name.trim();
    if (!trimmedName) {
      return;
    }

    if (await onCreate({ name: trimmedName, isIncome, color, icon })) {
      setName('');
      onClose();
    }
  }

  return (
    <Row
      height={64}
      collapsed
      style={{
        padding: '6px 20px',
        gap: spacing.sm,
        alignItems: 'center',
        backgroundColor: theme.tableBackground,
      }}
    >
      <Cell width="flex" plain style={{ minWidth: 140 }}>
        <Input
          aria-label={t('Category name')}
          placeholder={t('Category name')}
          value={name}
          onChange={event => setName(event.currentTarget.value)}
        />
      </Cell>
      <Cell width={100} plain>
        <select
          aria-label={t('Category type')}
          value={isIncome ? 'income' : 'expense'}
          onChange={event =>
            setIsIncome(event.currentTarget.value === 'income')
          }
        >
          <option value="expense">
            <Trans>Expense</Trans>
          </option>
          <option value="income">
            <Trans>Income</Trans>
          </option>
        </select>
      </Cell>
      <Cell width={125} plain>
        <ColorPicker
          colorLabel={t('Category color')}
          value={color}
          onChange={nextColor => setColor(nextColor.toString('hex'))}
        >
          <Button
            variant="bare"
            aria-label={t('Category color')}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: spacing.xs,
            }}
          >
            <View
              style={{
                width: 16,
                height: 16,
                borderRadius: 4,
                backgroundColor: color,
              }}
            />
            <Text>{color}</Text>
          </Button>
        </ColorPicker>
      </Cell>
      <Cell width={125} plain>
        <select
          aria-label={t('Category icon')}
          value={icon}
          onChange={event => {
            if (isCategoryIcon(event.currentTarget.value)) {
              setIcon(event.currentTarget.value);
            }
          }}
        >
          {categoryIcons.map(option => (
            <option key={option.id} value={option.id}>
              {t(option.label)}
            </option>
          ))}
        </select>
      </Cell>
      <Cell width={130} plain>
        <View style={{ flexDirection: 'row', gap: spacing.xs }}>
          <Button onPress={() => void handleCreate()} isDisabled={!name.trim()}>
            <Trans>Add</Trans>
          </Button>
          <Button variant="normal" onPress={onClose}>
            <Trans>Cancel</Trans>
          </Button>
        </View>
      </Cell>
    </Row>
  );
}

type CategoryGroupSettingsProps = {
  group: CategoryGroupEntity;
  onUpdate: (
    group: CategoryGroupEntity,
    fields: Partial<Pick<CategoryGroupEntity, 'color' | 'icon'>>,
  ) => void;
  onDelete: (id: string) => void;
  onAddSubcategory: () => void;
};

function CategoryGroupSettings({
  group,
  onUpdate,
  onDelete,
  onAddSubcategory,
}: CategoryGroupSettingsProps) {
  const { t } = useTranslation();
  const color = getCategoryColor(group.color);
  const icon = getCategoryIcon(group.icon);

  return (
    <Row
      collapsed
      style={{ padding: '0 20px', backgroundColor: theme.tableBackground }}
    >
      <Cell
        width="flex"
        plain
        style={{ gap: spacing.sm, alignItems: 'center' }}
      >
        <CategoryGroupIcon color={color} icon={icon.id} />
        <Text style={{ fontWeight: 600 }}>{group.name}</Text>
      </Cell>
      <Cell width={100} value={t(group.is_income ? 'Income' : 'Expense')} />
      <Cell width={125} plain>
        <ColorPicker
          colorLabel={t('Category color for {{name}}', { name: group.name })}
          value={color}
          onChange={nextColor =>
            onUpdate(group, { color: nextColor.toString('hex') })
          }
        >
          <Button
            variant="bare"
            aria-label={t('Category color for {{name}}', { name: group.name })}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: spacing.xs,
            }}
          >
            <View
              style={{
                width: 16,
                height: 16,
                borderRadius: 4,
                backgroundColor: color,
              }}
            />
            <Text>{color}</Text>
          </Button>
        </ColorPicker>
      </Cell>
      <Cell width={125} plain>
        <select
          aria-label={t('Category icon for {{name}}', { name: group.name })}
          value={icon.id}
          onChange={event => {
            if (isCategoryIcon(event.currentTarget.value)) {
              onUpdate(group, { icon: event.currentTarget.value });
            }
          }}
        >
          {categoryIcons.map(option => (
            <option key={option.id} value={option.id}>
              {t(option.label)}
            </option>
          ))}
        </select>
      </Cell>
      <Cell width={130} plain>
        <View style={{ flexDirection: 'row', gap: spacing.xs }}>
          <Button
            variant="bare"
            aria-label={t('Add subcategory to {{name}}', { name: group.name })}
            onPress={onAddSubcategory}
          >
            <SvgAdd width={14} height={14} />
          </Button>
          <Button
            variant="bare"
            aria-label={t('Delete category {{name}}', { name: group.name })}
            onPress={() => onDelete(group.id)}
          >
            <SvgDelete width={14} height={14} />
          </Button>
        </View>
      </Cell>
    </Row>
  );
}

type SubcategorySettingsProps = {
  category: CategoryEntity;
  group: CategoryGroupEntity;
  onDelete: (id: string) => void;
};

function SubcategorySettings({
  category,
  group,
  onDelete,
}: SubcategorySettingsProps) {
  const { t } = useTranslation();
  const color = getCategoryColor(group.color);
  const icon = getCategoryIcon(group.icon);
  const Icon = icon.Icon;

  return (
    <Row
      collapsed
      style={{ padding: '0 20px', backgroundColor: theme.tableBackground }}
    >
      <Cell width="flex" plain style={{ paddingLeft: spacing.xl }}>
        <Text>{category.name}</Text>
      </Cell>
      <Cell width={100} value={t(group.is_income ? 'Income' : 'Expense')} />
      <Cell width={125} plain>
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: spacing.xs,
          }}
        >
          <View
            style={{
              width: 16,
              height: 16,
              borderRadius: 4,
              backgroundColor: color,
            }}
          />
          <Text>{color}</Text>
        </View>
      </Cell>
      <Cell width={125} plain>
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: spacing.xs,
          }}
        >
          <Icon width={16} height={16} style={{ color }} />
          <Trans>Inherited</Trans>
        </View>
      </Cell>
      <Cell width={130} plain>
        <Button
          variant="bare"
          aria-label={t('Delete subcategory {{name}}', {
            name: category.name,
          })}
          onPress={() => onDelete(category.id)}
        >
          <SvgDelete width={14} height={14} />
        </Button>
      </Cell>
    </Row>
  );
}

type SubcategoryCreationRowProps = {
  group: CategoryGroupEntity;
  onCreate: (name: string) => Promise<boolean>;
  onClose: () => void;
};

function SubcategoryCreationRow({
  group,
  onCreate,
  onClose,
}: SubcategoryCreationRowProps) {
  const { t } = useTranslation();
  const [name, setName] = useState('');
  const color = getCategoryColor(group.color);
  const icon = getCategoryIcon(group.icon);
  const Icon = icon.Icon;

  async function handleCreate() {
    const trimmedName = name.trim();
    if (trimmedName && (await onCreate(trimmedName))) {
      setName('');
      onClose();
    }
  }

  return (
    <Row
      height={52}
      collapsed
      style={{
        padding: '6px 20px',
        gap: spacing.sm,
        alignItems: 'center',
        backgroundColor: theme.tableBackground,
      }}
    >
      <Cell
        width="flex"
        plain
        style={{ minWidth: 140, paddingLeft: spacing.xl }}
      >
        <Input
          aria-label={t('Subcategory name for {{name}}', { name: group.name })}
          placeholder={t('Subcategory name')}
          value={name}
          onChange={event => setName(event.currentTarget.value)}
        />
      </Cell>
      <Cell width={100} value={t(group.is_income ? 'Income' : 'Expense')} />
      <Cell width={125} plain>
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: spacing.xs,
          }}
        >
          <View
            style={{
              width: 16,
              height: 16,
              borderRadius: 4,
              backgroundColor: color,
            }}
          />
          <Text>{color}</Text>
        </View>
      </Cell>
      <Cell width={125} plain>
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: spacing.xs,
          }}
        >
          <Icon width={16} height={16} style={{ color }} />
          <Trans>Inherited</Trans>
        </View>
      </Cell>
      <Cell width={130} plain>
        <View style={{ flexDirection: 'row', gap: spacing.xs }}>
          <Button onPress={() => void handleCreate()} isDisabled={!name.trim()}>
            <Trans>Add</Trans>
          </Button>
          <Button variant="normal" onPress={onClose}>
            <Trans>Cancel</Trans>
          </Button>
        </View>
      </Cell>
    </Row>
  );
}

export function CategorySettings() {
  const { t } = useTranslation();
  const { data: { grouped = [] } = {} } = useCategories();
  const queryClient = useQueryClient();
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [filter, setFilter] = useState('');
  const [isCreatingCategory, setIsCreatingCategory] = useState(false);
  const [subcategoryGroupId, setSubcategoryGroupId] = useState<string | null>(
    null,
  );
  const { mutateAsync: updateCategoryGroup } = useUpdateCategoryGroupMutation();
  const { mutateAsync: deleteCategoryGroup } = useDeleteCategoryGroupMutation();
  const { mutateAsync: deleteCategory } = useDeleteCategoryMutation();

  async function runAction(action: () => Promise<void>): Promise<boolean> {
    try {
      await action();
      await queryClient.invalidateQueries({
        queryKey: categoryQueries.all(),
      });
      setErrorMessage(null);
      return true;
    } catch (error) {
      console.error('Category settings update failed:', error);
      setErrorMessage(t('Could not save category changes. Please try again.'));
      return false;
    }
  }

  function createGroup(
    isIncome: boolean,
    values: { name: string; color: string; icon: CategoryIcon },
  ) {
    return runAction(async () => {
      await send('category-group-create', { ...values, isIncome });
    });
  }

  function updateGroup(
    group: CategoryGroupEntity,
    fields: Partial<Pick<CategoryGroupEntity, 'color' | 'icon'>>,
  ) {
    void runAction(async () => {
      await updateCategoryGroup({
        group: { ...group, ...fields },
      });
    });
  }

  function createSubcategory(group: CategoryGroupEntity, name: string) {
    return runAction(async () => {
      await send('category-create', {
        name,
        groupId: group.id,
        isIncome: Boolean(group.is_income),
      });
    });
  }

  const normalizedFilter = getNormalisedString(filter);
  const filteredGroups = useMemo(
    () =>
      grouped.flatMap(group => {
        const categories = group.categories ?? [];
        if (!normalizedFilter) {
          return [{ ...group, categories }];
        }

        const matchesGroup = getNormalisedString(group.name).includes(
          normalizedFilter,
        );
        const matchingCategories = matchesGroup
          ? categories
          : categories.filter(category =>
              getNormalisedString(category.name).includes(normalizedFilter),
            );

        return matchesGroup || matchingCategories.length > 0
          ? [{ ...group, categories: matchingCategories }]
          : [];
      }),
    [grouped, normalizedFilter],
  );

  return (
    <SettingsSections title={t('Categories')}>
      {errorMessage && (
        <Text role="alert" style={{ color: theme.errorText }}>
          {errorMessage}
        </Text>
      )}
      <ManagePage
        actions={
          <Button
            variant="primary"
            isDisabled={isCreatingCategory}
            onPress={() => setIsCreatingCategory(true)}
          >
            <SvgAdd
              width={10}
              height={10}
              style={{ marginRight: spacing.xs }}
            />
            <Trans>Add new category</Trans>
          </Button>
        }
        search={
          <Search
            placeholder={t('Filter categories…')}
            width="100%"
            value={filter}
            onChange={setFilter}
          />
        }
      >
        <View style={styles.tableContainer} data-testid="categories-list">
          <TableHeader>
            <Cell value={t('Category')} width="flex" />
            <Cell value={t('Type')} width={100} />
            <Cell value={t('Color')} width={125} />
            <Cell value={t('Icon')} width={125} />
            <Cell width={130} />
          </TableHeader>
          {isCreatingCategory && (
            <NewCategoryGroupForm
              onClose={() => setIsCreatingCategory(false)}
              onCreate={values =>
                createGroup(values.isIncome, {
                  name: values.name,
                  color: values.color,
                  icon: values.icon,
                })
              }
            />
          )}
          {filteredGroups.length === 0 ? (
            <EmptyMessage>
              {grouped.length === 0 ? (
                <Trans>No categories yet</Trans>
              ) : (
                <Trans>No categories match search</Trans>
              )}
            </EmptyMessage>
          ) : (
            filteredGroups.map(group => (
              <Fragment key={group.id}>
                <CategoryGroupSettings
                  group={group}
                  onUpdate={updateGroup}
                  onDelete={id => {
                    void runAction(async () => {
                      await deleteCategoryGroup({ id });
                    });
                  }}
                  onAddSubcategory={() => setSubcategoryGroupId(group.id)}
                />
                {subcategoryGroupId === group.id && (
                  <SubcategoryCreationRow
                    group={group}
                    onClose={() => setSubcategoryGroupId(null)}
                    onCreate={name => createSubcategory(group, name)}
                  />
                )}
                {group.categories?.map(category => (
                  <SubcategorySettings
                    key={category.id}
                    category={category}
                    group={group}
                    onDelete={id => {
                      void runAction(async () => {
                        await deleteCategory({ id });
                      });
                    }}
                  />
                ))}
              </Fragment>
            ))
          )}
        </View>
      </ManagePage>
    </SettingsSections>
  );
}

export function SettingsIndex() {
  const { t } = useTranslation();
  const { isNarrowWidth } = useResponsive();
  const [budgetName] = useMetadataPref('budgetName');
  const dispatch = useDispatch();

  if (!isNarrowWidth) {
    return <Navigate to="/settings/general" replace />;
  }

  return (
    <Page header={t('Settings')}>
      <View
        data-testid="settings"
        style={{
          marginTop: 10,
          flexShrink: 0,
          gap: 30,
          paddingBottom: MOBILE_NAV_HEIGHT,
        }}
      >
        <View
          style={{
            gap: 10,
            flexDirection: 'row',
            alignItems: 'flex-end',
            width: '100%',
          }}
        >
          {/* The only spot to close a budget on mobile */}
          <FormField style={{ flex: 1 }}>
            <FormLabel title={t('Budget name')} />
            <Input
              value={budgetName}
              disabled
              style={{ color: theme.buttonNormalDisabledText }}
            />
          </FormField>
          <Button
            onPress={() => void dispatch(closeBudget())}
            style={{ flexShrink: 0 }}
          >
            <Trans>Switch file</Trans>
          </Button>
        </View>
        <SettingsNav />
      </View>
    </Page>
  );
}

export function GeneralSettings() {
  const { t } = useTranslation();
  const { isNarrowWidth } = useResponsive();
  const [fileId] = useMetadataPref('cloudFileId');
  const serverURL = useServerURL();
  const [appLockStatus, setAppLockStatus] = useAppLockStatus();

  return (
    <SettingsSections title={t('General')}>
      <About />
      <ThemeSettings />
      {!isNarrowWidth && <SidebarSettings />}
      <FormatSettings />
      <LanguageSettings />
      <SettingsGroup title={t('Budget')}>
        <BudgetTypeSettings />
      </SettingsGroup>
      {(serverURL || appLockStatus) && (
        <SettingsGroup title={t('Security')}>
          {appLockStatus && (
            <AppLockSettings
              status={appLockStatus}
              onStatusChange={setAppLockStatus}
            />
          )}
          <AuthSettings />
          <EncryptionSettings />
          {serverURL && fileId && (
            <ApiKeys key={`${serverURL}:${fileId}`} fileId={fileId} />
          )}
        </SettingsGroup>
      )}
      <SettingsGroup title={t('Data')}>
        {isElectron() && <Backups />}
        <ExportBudget />
      </SettingsGroup>
    </SettingsSections>
  );
}

export function GoogleDriveBackupSettingsPage() {
  const { t } = useTranslation();

  return (
    <SettingsSections title={t('Google Drive')}>
      <GoogleDriveBackupSettings />
    </SettingsSections>
  );
}

export function Settings() {
  const { t } = useTranslation();
  const { isNarrowWidth } = useResponsive();
  const dispatch = useDispatch();
  const [defaultCurrencyCode] = useSyncedPref('defaultCurrencyCode');
  const hasDefaultCurrencyCode =
    defaultCurrencyCode != null && defaultCurrencyCode !== '';

  useEffect(() => {
    const unlisten = listen('prefs-updated', () => {
      void dispatch(loadPrefs());
    });

    void dispatch(loadPrefs());
    return () => unlisten();
  }, [dispatch]);

  useEffect(() => {
    if (hasDefaultCurrencyCode) {
      void dispatch(saveSyncedPrefs({ prefs: { defaultCurrencyCode: '' } }));
    }
  }, [dispatch, hasDefaultCurrencyCode]);

  if (isNarrowWidth) {
    return <Outlet />;
  }

  return (
    <Page header={t('Settings')}>
      <View
        style={{
          flexDirection: 'row',
          flex: 1,
          gap: spacing.xl,
          paddingTop: 10,
        }}
      >
        <SettingsNav />
        <View style={{ flex: 1, overflowY: 'auto' }}>
          <Outlet />
        </View>
      </View>
    </Page>
  );
}
