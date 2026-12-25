import { useState } from 'react';
import type { ReactNode } from 'react';
import { Trans, useTranslation } from 'react-i18next';

import { Button } from '@myfinances/components/button';
import { SvgMenu } from '@myfinances/components/icons/v1';
import { theme } from '@myfinances/components/theme';
import { View } from '@myfinances/components/view';

import { mobileNavClearance } from '#components/mobile/MobileNavTabs';
import { useSyncedPref } from '#hooks/useSyncedPref';

import {
  addHomeView,
  moveHomeView,
  parseHomeLayout,
  removeHomeView,
  resolveHomeLayout,
} from './homeLayout';
import type { HomeLayout } from './homeLayout';

export type HomeViewDefinition = {
  id: string;
  name: string;
  description: string;
  isDefault: boolean;
  isSuggested?: boolean;
  render: (isArranging: boolean) => ReactNode;
};

const BUTTON_STYLE = { minWidth: 44, minHeight: 44 };

// The views below the summary, with the controls to arrange them at the end.
export function HomeViews({ views }: { views: HomeViewDefinition[] }) {
  const { t } = useTranslation();
  const [savedLayout, setSavedLayout] = useSyncedPref('home-layout');
  const [isArranging, setIsArranging] = useState(false);
  const layout = resolveHomeLayout(parseHomeLayout(savedLayout), views);
  const viewsById = new Map(views.map(view => [view.id, view]));
  const byId = (ids: string[]) =>
    ids.flatMap(id => {
      const view = viewsById.get(id);
      return view ? [view] : [];
    });
  const hiddenViews = byId(layout.hidden).sort(
    (left, right) =>
      Number(right.isSuggested ?? false) - Number(left.isSuggested ?? false),
  );

  function save(next: HomeLayout) {
    setSavedLayout(JSON.stringify(next));
  }

  return (
    <View
      data-testid="reports-overview"
      style={{
        flexShrink: 0,
        gap: 8,
        paddingBottom: mobileNavClearance(16),
      }}
    >
      {byId(layout.visible).map((view, index) => (
        <View
          key={view.id}
          data-testid="home-view"
          style={{ flexShrink: 0, gap: 4 }}
        >
          {isArranging && (
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 4,
              }}
            >
              <View style={{ flex: 1, minWidth: 0, fontWeight: 700 }}>
                {view.name}
              </View>
              <Button
                aria-label={t('Move view up')}
                isDisabled={index === 0}
                onPress={() => save(moveHomeView(layout, view.id, -1))}
                style={BUTTON_STYLE}
              >
                ↑
              </Button>
              <Button
                aria-label={t('Move view down')}
                isDisabled={index === layout.visible.length - 1}
                onPress={() => save(moveHomeView(layout, view.id, 1))}
                style={BUTTON_STYLE}
              >
                ↓
              </Button>
              <Button
                aria-label={t('Remover {{name}}', { name: view.name })}
                onPress={() => save(removeHomeView(layout, view.id))}
                style={BUTTON_STYLE}
              >
                <Trans>Remover</Trans>
              </Button>
            </View>
          )}
          {view.render(isArranging)}
        </View>
      ))}

      <Button
        onPress={() => setIsArranging(!isArranging)}
        style={{
          alignSelf: 'center',
          minHeight: 44,
          marginTop: 8,
          borderRadius: 10,
          padding: '0 16px',
          gap: 8,
        }}
      >
        <SvgMenu width={16} height={16} />
        {isArranging ? (
          <Trans>Concluir layout</Trans>
        ) : (
          <Trans>Arrumar layout</Trans>
        )}
      </Button>

      {isArranging && (
        <View data-testid="home-hidden-views" style={{ gap: 8 }}>
          <View style={{ fontWeight: 700 }}>
            <Trans>Outras visões</Trans>
          </View>
          {hiddenViews.length === 0 && (
            <View style={{ fontSize: 12, color: theme.pageTextSubdued }}>
              <Trans>Todas as visões já estão na tela.</Trans>
            </View>
          )}
          {hiddenViews.map(view => (
            <View
              key={view.id}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 8,
                padding: 12,
                border: `1px solid ${theme.settingsCardBorder}`,
                borderRadius: 10,
                backgroundColor: theme.settingsCardBackground,
              }}
            >
              <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                <View style={{ fontWeight: 700 }}>{view.name}</View>
                <View style={{ fontSize: 12, color: theme.pageTextSubdued }}>
                  {view.description}
                </View>
                {view.isSuggested && (
                  <View style={{ fontSize: 11, color: theme.pageTextLink }}>
                    <Trans>Sugestão</Trans>
                  </View>
                )}
              </View>
              <Button
                variant="primary"
                aria-label={t('Adicionar {{name}}', { name: view.name })}
                onPress={() => save(addHomeView(layout, view.id))}
                style={BUTTON_STYLE}
              >
                <Trans>Adicionar</Trans>
              </Button>
            </View>
          ))}
          <Button
            variant="bare"
            onPress={() => setSavedLayout('')}
            style={{ minHeight: 44, color: theme.pageTextLink }}
          >
            <Trans>Restaurar layout padrão</Trans>
          </Button>
        </View>
      )}
    </View>
  );
}
