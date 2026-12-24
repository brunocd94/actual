import { useTranslation } from 'react-i18next';

import { Button } from '@actual-app/components/button';
import { theme } from '@actual-app/components/theme';
import { View } from '@actual-app/components/view';

export type PlanningViewId = 'month' | 'forecast' | 'timeline' | 'evolution';

export function isPlanningView(value: string | null): value is PlanningViewId {
  return ['month', 'forecast', 'timeline', 'evolution'].includes(value ?? '');
}

export function PlanningTabs({
  view,
  onChange,
}: {
  view: PlanningViewId;
  onChange: (view: PlanningViewId) => void;
}) {
  const { t } = useTranslation();
  const tabs: { id: PlanningViewId; label: string }[] = [
    { id: 'month', label: t('Mês') },
    { id: 'forecast', label: t('Previsão') },
    { id: 'timeline', label: t('Fechamentos') },
    { id: 'evolution', label: t('Evolução') },
  ];

  return (
    <View
      style={{
        flexDirection: 'row',
        flexShrink: 0,
        borderBottom: `1px solid ${theme.tableBorder}`,
      }}
    >
      {tabs.map(tab => (
        <Button
          key={tab.id}
          variant="bare"
          aria-pressed={tab.id === view}
          onPress={() => onChange(tab.id)}
          style={{
            flex: 1,
            padding: '10px 2px',
            borderRadius: 0,
            fontSize: 12,
            fontWeight: tab.id === view ? 700 : 400,
            color: tab.id === view ? theme.pageText : theme.pageTextSubdued,
            borderBottom: `2px solid ${
              tab.id === view ? theme.pageTextPositive : 'transparent'
            }`,
          }}
        >
          {tab.label}
        </Button>
      ))}
    </View>
  );
}
