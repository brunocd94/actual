import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router';

import { Button } from '@myfinances/components/button';
import { View } from '@myfinances/components/view';

import { MobileBackButton } from '#components/mobile/MobileBackButton';
import { mobileNavClearance } from '#components/mobile/MobileNavTabs';
import { MobilePageHeader, Page } from '#components/Page';
import { useNavigate } from '#hooks/useNavigate';
import type { FixedEntryType } from '#util/fixedEntries';

import { FixedEntriesList } from './FixedEntriesList';

export function FixedEntriesPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const tabs: Array<{ type: FixedEntryType; label: string }> = [
    { type: 'expense', label: t('Despesas') },
    { type: 'income', label: t('Receitas') },
    { type: 'transfer', label: t('Transferências') },
  ];
  const type =
    tabs.find(tab => tab.type === searchParams.get('tab'))?.type ?? 'expense';

  return (
    <Page
      header={
        <MobilePageHeader
          title={t('Lançamentos fixos')}
          leftContent={<MobileBackButton onPress={() => navigate(-1)} />}
        />
      }
      padding={0}
    >
      <View
        style={{
          // Grows with its content, so the page scrolls past the navigation.
          flexShrink: 0,
          gap: 12,
          padding: 12,
          paddingBottom: mobileNavClearance(12),
        }}
      >
        <View style={{ flexDirection: 'row', flexShrink: 0, gap: 6 }}>
          {tabs.map(tab => (
            <Button
              key={tab.type}
              variant={tab.type === type ? 'primary' : 'normal'}
              aria-pressed={tab.type === type}
              onPress={() =>
                setSearchParams({ tab: tab.type }, { replace: true })
              }
              style={{ flex: 1, minHeight: 44 }}
            >
              {tab.label}
            </Button>
          ))}
        </View>
        <FixedEntriesList type={type} />
      </View>
    </Page>
  );
}
