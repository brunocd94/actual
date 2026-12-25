import { useState } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router';

import { Button } from '@myfinances/components/button';
import { Text } from '@myfinances/components/text';
import { theme } from '@myfinances/components/theme';
import { View } from '@myfinances/components/view';
import * as monthUtils from '@myfinances/core/shared/months';

import { MobileBackButton } from '#components/mobile/MobileBackButton';
import { MobileMonthPicker } from '#components/mobile/MobileMonthPicker';
import { mobileNavClearance } from '#components/mobile/MobileNavTabs';
import { MobilePageHeader, Page } from '#components/Page';
import { useNavigate } from '#hooks/useNavigate';

import { ExpenseBreakdown } from './ExpenseBreakdown';
import { useExpenseByCategory } from './useExpenseByCategory';
import type { ExpenseDateBasis } from './useExpenseByCategory';

export function ExpenseChartPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [month, setMonth] = useState(
    searchParams.get('month') ?? monthUtils.currentMonth(),
  );
  const [dateBasis, setDateBasis] = useState<ExpenseDateBasis>('due');
  const { isLoading, slices } = useExpenseByCategory(month, dateBasis);

  return (
    <Page
      header={
        <MobilePageHeader
          title={t('Despesas por categoria')}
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
        <MobileMonthPicker month={month} onChange={setMonth} />

        <View style={{ flexDirection: 'row', gap: 8 }}>
          {(
            [
              ['due', t('Vencimento')],
              ['purchase', t('Data da compra')],
            ] as const
          ).map(([basis, label]) => (
            <Button
              key={basis}
              variant={dateBasis === basis ? 'primary' : 'normal'}
              aria-pressed={dateBasis === basis}
              onPress={() => setDateBasis(basis)}
              style={{ flex: 1, minHeight: 36 }}
            >
              {label}
            </Button>
          ))}
        </View>

        {isLoading ? (
          <Text style={{ color: theme.pageTextSubdued }}>
            <Trans>Loading...</Trans>
          </Text>
        ) : slices.length === 0 ? (
          <View
            style={{
              alignItems: 'center',
              padding: 24,
              borderWidth: 1,
              borderColor: theme.settingsCardBorder,
              borderRadius: 14,
              backgroundColor: theme.settingsCardBackground,
            }}
          >
            <Text style={{ color: theme.pageTextSubdued }}>
              <Trans>Nenhuma despesa neste mês</Trans>
            </Text>
          </View>
        ) : (
          <ExpenseBreakdown key={`${month}:${dateBasis}`} slices={slices} />
        )}
      </View>
    </Page>
  );
}
