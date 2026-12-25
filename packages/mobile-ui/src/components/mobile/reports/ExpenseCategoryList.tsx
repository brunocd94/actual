import { useTranslation } from 'react-i18next';

import { Button } from '@myfinances/components/button';
import { theme } from '@myfinances/components/theme';
import { View } from '@myfinances/components/view';

import { FinancialText } from '#components/FinancialText';
import { PrivacyFilter } from '#components/PrivacyFilter';
import { useFormat } from '#hooks/useFormat';
import { formatAccountAmount } from '#util/formatAccountAmount';

import type { ExpenseSlice } from './expenseSlices';

// One line per category; the selected one opens into its subcategories.
export function ExpenseCategoryList({
  slices,
  selectedId,
  onSelect,
}: {
  slices: readonly ExpenseSlice[];
  selectedId: string | null;
  onSelect: (id: string) => void;
}) {
  const { i18n } = useTranslation();
  const format = useFormat();
  const total = slices.reduce((sum, slice) => sum + slice.amount, 0);
  const amount = (value: number) => (
    <PrivacyFilter>
      <FinancialText>{formatAccountAmount(value, format)}</FinancialText>
    </PrivacyFilter>
  );

  return (
    <View
      style={{
        flexShrink: 0,
        padding: '0 12px',
        border: `1px solid ${theme.settingsCardBorder}`,
        borderRadius: 14,
        backgroundColor: theme.settingsCardBackground,
      }}
    >
      {slices.map((slice, index) => {
        const isOpen = slice.id === selectedId;
        return (
          <View
            key={slice.id}
            style={{
              ...(index > 0 && {
                borderTop: `1px solid ${theme.settingsCardBorder}`,
              }),
            }}
          >
            <Button
              variant="bare"
              data-testid="expense-category"
              aria-expanded={isOpen}
              onPress={() => onSelect(slice.id)}
              style={{
                minHeight: 40,
                gap: 8,
                padding: '4px 0',
                justifyContent: 'flex-start',
                textAlign: 'left',
              }}
            >
              <View
                aria-hidden="true"
                style={{
                  width: 10,
                  height: 10,
                  flexShrink: 0,
                  borderRadius: 3,
                  backgroundColor: slice.color,
                }}
              />
              <View style={{ flex: 1, minWidth: 0, fontWeight: 700 }}>
                {slice.name}
              </View>
              <FinancialText
                style={{ fontSize: 12, color: theme.pageTextSubdued }}
              >
                {Math.round((slice.amount / total) * 100).toLocaleString(
                  i18n.language,
                )}
                %
              </FinancialText>
              <View style={{ fontWeight: 700 }}>{amount(slice.amount)}</View>
            </Button>
            {isOpen &&
              slice.children.map(child => (
                <View
                  key={child.id}
                  style={{
                    flexDirection: 'row',
                    justifyContent: 'space-between',
                    gap: 8,
                    padding: '0 0 6px 18px',
                    fontSize: 12,
                    color: theme.pageTextSubdued,
                  }}
                >
                  <View style={{ minWidth: 0 }}>{child.name}</View>
                  {amount(child.amount)}
                </View>
              ))}
          </View>
        );
      })}
    </View>
  );
}
