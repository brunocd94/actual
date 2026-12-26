import { Trans, useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router';

import { Text } from '@myfinances/components/text';
import { theme } from '@myfinances/components/theme';
import { View } from '@myfinances/components/view';

import { MobileBackButton } from '#components/mobile/MobileBackButton';
import { MobileMonthPicker } from '#components/mobile/MobileMonthPicker';
import { mobileNavClearance } from '#components/mobile/MobileNavTabs';
import { MobilePageHeader, Page } from '#components/Page';
import { useNavigate } from '#hooks/useNavigate';
import { useSelectedMonth } from '#hooks/useSelectedMonth';

import { ExpenseBreakdown } from './ExpenseBreakdown';
import { useExpenseByCategory } from './useExpenseByCategory';

export function ExpenseChartPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [month, setMonth] = useSelectedMonth();
  const type = searchParams.get('type') === 'income' ? 'income' : 'expense';
  const { isLoading, slices } = useExpenseByCategory(month, type);

  return (
    <Page
      header={
        <MobilePageHeader
          title={
            type === 'income'
              ? t('Receitas por categoria')
              : t('Despesas por categoria')
          }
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
              {type === 'income' ? (
                <Trans>Nenhuma receita neste mês</Trans>
              ) : (
                <Trans>Nenhuma despesa neste mês</Trans>
              )}
            </Text>
          </View>
        ) : (
          <ExpenseBreakdown
            key={`${month}:${type}`}
            slices={slices}
            isIncome={type === 'income'}
          />
        )}
      </View>
    </Page>
  );
}
