import { useEffect, useRef, useState } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import { useLocation, useParams } from 'react-router';

import { Button } from '@myfinances/components/button';
import { styles } from '@myfinances/components/styles';
import { Text } from '@myfinances/components/text';
import { theme } from '@myfinances/components/theme';
import { spacing } from '@myfinances/components/tokens';
import { View } from '@myfinances/components/view';
import { send } from '@myfinances/core/platform/client/connection';
import * as undo from '@myfinances/core/platform/client/undo';
import type { TagEntity } from '@myfinances/core/types/models';

import { MobileBackButton } from '#components/mobile/MobileBackButton';
import {
  FieldLabel,
  InputField,
  TapField,
} from '#components/mobile/MobileForms';
import { withFilterParam } from '#components/mobile/utils';
import { MobilePageHeader, Page } from '#components/Page';
import { useNavigate } from '#hooks/useNavigate';
import { useQuickStatus } from '#hooks/useQuickStatus';
import { useTagCSS } from '#hooks/useTagCSS';
import { useTags } from '#hooks/useTags';
import { useUndo } from '#hooks/useUndo';
import { pushModal } from '#modals/modalsSlice';
import { useDispatch } from '#redux';
import {
  useCreateTagMutation,
  useRenameTagMutation,
  useUpdateTagMutation,
} from '#tags';

import { sanitiseTagName, sanitiseTagNameInput } from './utils';

export function MobileTagEditPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const location = useLocation();
  const tagsListPath = `/settings/categories${location.search}`;
  const { data: tags = [], isPending, isPlaceholderData } = useTags();

  const isNew = id === 'new';
  const isLoading = isPending || isPlaceholderData;
  const tag = isNew ? undefined : tags.find(candidate => candidate.id === id);
  const isMissing = !isNew && !isLoading && tag == null;

  useEffect(() => {
    if (isMissing) {
      void navigate(tagsListPath, { replace: true });
    }
  }, [isMissing, navigate, tagsListPath]);

  if (!isNew && tag == null) {
    return (
      <Page
        header={
          <MobilePageHeader
            title={t('Loading...')}
            leftContent={<MobileBackButton onPress={() => navigate(-1)} />}
          />
        }
        padding={0}
      >
        <View
          style={{
            flex: 1,
            backgroundColor: theme.mobilePageBackground,
            justifyContent: 'center',
            alignItems: 'center',
          }}
        >
          <Text>
            <Trans>Loading tag...</Trans>
          </Text>
        </View>
      </Page>
    );
  }

  return <TagEditForm key={tag?.id ?? 'new'} tag={tag} />;
}

type TagEditFormProps = {
  tag?: TagEntity;
};

function getTagValues(tag: TagEntity | undefined) {
  return {
    name: tag?.tag ?? '',
    color: tag?.color ?? null,
    description: tag?.description ?? '',
  };
}

function TagEditForm({ tag }: TagEditFormProps) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const location = useLocation();
  const { showUndoNotification } = useUndo();
  const { showSuccess, showError } = useQuickStatus();
  const getTagCSS = useTagCSS({ ellipsis: true });
  const { mutateAsync: createTag, isPending: isCreating } =
    useCreateTagMutation();
  const { mutateAsync: updateTag, isPending: isUpdating } =
    useUpdateTagMutation();
  const { mutateAsync: renameTag, isPending: isRenaming } =
    useRenameTagMutation();

  const filter = new URLSearchParams(location.search).get('filter') ?? '';
  const editPath = `${location.pathname}${location.search}`;
  const tagsListPath = `/settings/categories${location.search}`;
  const unfilteredTagsListPath = `/settings/categories${withFilterParam(location.search, '')}`;

  const isMountedRef = useRef(true);
  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const [nameInput, setNameInput] = useState(
    tag?.tag ?? sanitiseTagName(filter),
  );
  const [color, setColor] = useState<string | null>(tag?.color ?? null);
  const [description, setDescription] = useState(tag?.description ?? '');
  const [isSaving, setIsSaving] = useState(false);
  const [syncedValues, setSyncedValues] = useState(() => getTagValues(tag));

  const name = nameInput.trim();
  const isBusy = isSaving || isCreating || isUpdating || isRenaming;

  const tagValues = getTagValues(tag);
  const hasNewTagValues =
    tagValues.name !== syncedValues.name ||
    tagValues.color !== syncedValues.color ||
    tagValues.description !== syncedValues.description;
  if (tag != null && hasNewTagValues && !isBusy) {
    const isDirty =
      name !== syncedValues.name ||
      color !== syncedValues.color ||
      description.trim() !== syncedValues.description;
    setSyncedValues(tagValues);
    if (!isDirty) {
      setNameInput(tagValues.name);
      setColor(tagValues.color);
      setDescription(tagValues.description);
    }
  }

  const canSave = name !== '' && !isBusy;

  const withUndoReturningTo = async (
    path: string,
    action: () => Promise<void>,
  ) => {
    undo.setUndoState('url', path);
    try {
      await action();
      return true;
    } catch {
      if (isMountedRef.current) {
        undo.setUndoState('url', editPath);
      }
      return false;
    }
  };

  const goTo = (path: string) => {
    if (isMountedRef.current) {
      void navigate(path);
    }
  };

  const onSave = async () => {
    if (!canSave) {
      return;
    }

    const trimmedDescription = description.trim();

    if (tag == null) {
      const isCreated = await withUndoReturningTo(
        unfilteredTagsListPath,
        async () => {
          await createTag({
            tag: { tag: name, color, description: trimmedDescription || null },
          });
        },
      );
      if (isCreated) {
        showSuccess(t('Tag criada com sucesso'));
      } else {
        showError(t('Não foi possível criar a tag'), {
          expected: t('a tag ser criada.'),
        });
      }
      if (!isCreated) {
        return;
      }
      showUndoNotification({
        message: t('Tag "{{name}}" created', { name: `#${name}` }),
      });
      goTo(unfilteredTagsListPath);
      return;
    }

    const hasNewDetails =
      color !== (tag.color ?? null) ||
      trimmedDescription !== (tag.description ?? '');
    const hasNewName = name !== tag.tag;
    let savedCount = 0;

    setIsSaving(true);
    const isSaved = await withUndoReturningTo(tagsListPath, async () => {
      if (hasNewName) {
        await renameTag({ id: tag.id, tag: name });
        savedCount++;
      }
      if (hasNewDetails) {
        await updateTag({
          tag: {
            ...tag,
            tag: name,
            color,
            description: trimmedDescription || null,
          },
        });
        savedCount++;
      }
    });
    if (isMountedRef.current) {
      setIsSaving(false);
      if (isSaved) {
        showSuccess(t('Tag atualizada com sucesso'));
      } else {
        showError(t('Não foi possível atualizar a tag'), {
          expected: t('a tag ser gravada com o que você informou.'),
          actual:
            savedCount > 0
              ? t('Só parte da alteração foi gravada.')
              : undefined,
        });
      }
    }

    if (savedCount > 0) {
      showUndoNotification({
        message: t('Tag "{{name}}" saved', { name: `#${name}` }),
        ...(savedCount > 1 && {
          button: {
            title: t('Undo'),
            action: async () => {
              await send('undo');
              await send('undo');
            },
          },
        }),
      });
    }
    if (isSaved) {
      goTo(tagsListPath);
    }
  };

  const onChooseColor = () => {
    dispatch(
      pushModal({
        modal: {
          name: 'tag-color',
          options: { tagName: name, color, onSelect: setColor },
        },
      }),
    );
  };

  return (
    <Page
      header={
        <MobilePageHeader
          title={tag == null ? t('New tag') : t('Edit tag')}
          leftContent={<MobileBackButton onPress={() => navigate(-1)} />}
        />
      }
      footer={
        <View
          style={{
            paddingLeft: styles.mobileEditingPadding,
            paddingRight: styles.mobileEditingPadding,
            paddingTop: 10,
            paddingBottom: 'calc(10px + env(safe-area-inset-bottom))',
            backgroundColor: theme.tableHeaderBackground,
            borderTopWidth: 1,
            borderColor: theme.tableBorder,
          }}
        >
          <Button
            variant="primary"
            onPress={onSave}
            isDisabled={!canSave}
            style={{ height: styles.mobileMinHeight }}
          >
            <Trans>Save</Trans>
          </Button>
        </View>
      }
      padding={0}
    >
      <FieldLabel title={t('Name')} />
      <InputField
        aria-label={t('Name')}
        aria-required
        autoFocus={tag == null}
        placeholder={t('Tag name')}
        value={`#${nameInput}`}
        onChangeValue={value => setNameInput(sanitiseTagNameInput(value))}
        onEnter={onSave}
      />
      <FieldLabel title={t('Color')} />
      <TapField
        aria-label={
          color == null
            ? t('Color, theme default')
            : t('Color, {{color}}', { color })
        }
        aria-haspopup="dialog"
        onPress={onChooseColor}
        style={{ gap: spacing.sm }}
      >
        <View style={{ flex: 1, minWidth: 0, alignItems: 'flex-start' }}>
          <span className={getTagCSS('', { color })}>#{name}</span>
        </View>
        <Text style={{ color: theme.pageTextLight, flexShrink: 0 }}>
          {color == null ? <Trans>Theme default</Trans> : color}
        </Text>
      </TapField>

      <FieldLabel title={t('Description')} />
      <InputField
        aria-label={t('Description')}
        placeholder={t('Tag description')}
        value={description}
        onChangeValue={setDescription}
        onEnter={onSave}
        autoCapitalize="sentences"
        autoCorrect="on"
      />
    </Page>
  );
}
