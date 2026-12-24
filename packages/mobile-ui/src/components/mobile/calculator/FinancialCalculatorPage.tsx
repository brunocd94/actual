import { useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { Trans, useTranslation } from 'react-i18next';

import { Button } from '@actual-app/components/button';
import { Input } from '@actual-app/components/input';
import { Text } from '@actual-app/components/text';
import { theme } from '@actual-app/components/theme';
import { View } from '@actual-app/components/view';
import { currencyToAmount } from '@actual-app/core/shared/util';

import { MobileBackButton } from '#components/mobile/MobileBackButton';
import { MOBILE_NAV_HEIGHT } from '#components/mobile/MobileNavTabs';
import { MobilePageHeader, Page } from '#components/Page';
import { useFormat } from '#hooks/useFormat';
import { useNavigate } from '#hooks/useNavigate';
import { formatAccountAmount } from '#util/formatAccountAmount';

export function calculateInstallmentPlan(
  totalCents: number,
  installments: number,
) {
  if (
    !Number.isInteger(totalCents) ||
    totalCents < 0 ||
    !Number.isInteger(installments) ||
    installments < 1
  ) {
    return [];
  }
  const base = Math.floor(totalCents / installments);
  const remainder = totalCents % installments;
  return Array.from(
    { length: installments },
    (_, index) => base + (index === installments - 1 ? remainder : 0),
  );
}

export function calculatePercentage(amount: number, percent: number) {
  return Math.round(amount * (percent / 100));
}

export function FinancialCalculatorPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const format = useFormat();
  const [total, setTotal] = useState('0');
  const [installments, setInstallments] = useState('1');
  const [percent, setPercent] = useState('10');

  const totalCents = useMemo(() => {
    // Reads the number format of the app, as in "1.234,56".
    return Math.round((currencyToAmount(total) ?? 0) * 100);
  }, [total]);
  const installmentCount = useMemo(
    () => Math.max(1, Number.parseInt(installments, 10) || 1),
    [installments],
  );
  const plan = calculateInstallmentPlan(totalCents, installmentCount);
  const percentValue = calculatePercentage(
    totalCents,
    Number(percent.replace(',', '.')) || 0,
  );

  return (
    <Page
      header={
        <MobilePageHeader
          title={t('Calculadora financeira')}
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
          paddingBottom: MOBILE_NAV_HEIGHT + 12,
        }}
      >
        <CalculatorField label={t('Valor total')}>
          <Input
            aria-label={t('Valor total')}
            inputMode="decimal"
            value={total}
            onChangeValue={setTotal}
            style={{ width: '100%', minHeight: 44 }}
          />
        </CalculatorField>

        <CalculatorField label={t('Parcelas')}>
          <Input
            aria-label={t('Parcelas')}
            inputMode="numeric"
            value={installments}
            onChangeValue={setInstallments}
            style={{ width: '100%', minHeight: 44 }}
          />
        </CalculatorField>

        <View
          style={{
            padding: 12,
            gap: 6,
            borderWidth: 1,
            borderColor: theme.settingsCardBorder,
            borderRadius: 12,
            backgroundColor: theme.settingsCardBackground,
          }}
        >
          <Text style={{ fontWeight: 700 }}>
            <Trans>Resultado das parcelas</Trans>
          </Text>
          {plan.map((amount, index) => (
            <View
              key={index}
              style={{
                flexDirection: 'row',
                justifyContent: 'space-between',
              }}
            >
              <Text style={{ color: theme.pageTextSubdued }}>
                {index + 1}/{installmentCount}
              </Text>
              <Text style={{ fontWeight: 700 }}>
                {formatAccountAmount(amount, format)}
              </Text>
            </View>
          ))}
        </View>

        <CalculatorField label={t('Porcentagem')}>
          <Input
            aria-label={t('Porcentagem')}
            inputMode="decimal"
            value={percent}
            onChangeValue={setPercent}
            style={{ width: '100%', minHeight: 44 }}
          />
        </CalculatorField>

        <View
          style={{
            minHeight: 64,
            justifyContent: 'center',
            alignItems: 'center',
            borderWidth: 1,
            borderColor: theme.settingsCardBorder,
            borderRadius: 12,
            backgroundColor: theme.settingsCardBackground,
          }}
        >
          <Text style={{ color: theme.pageTextSubdued }}>
            <Trans>Valor calculado</Trans>
          </Text>
          <Text style={{ fontSize: 22, fontWeight: 700 }}>
            {formatAccountAmount(percentValue, format)}
          </Text>
        </View>

        <Button
          variant="primary"
          onPress={() => {
            setTotal('0');
            setInstallments('1');
            setPercent('10');
          }}
          style={{ minHeight: 44 }}
        >
          <Trans>Limpar</Trans>
        </Button>
      </View>
    </Page>
  );
}

function CalculatorField({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <View style={{ gap: 6 }}>
      <Text style={{ color: theme.pageTextSubdued }}>{label}</Text>
      {children}
    </View>
  );
}
