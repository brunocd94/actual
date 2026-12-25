import { useState } from 'react';
import { Trans, useTranslation } from 'react-i18next';

import { Button } from '@myfinances/components/button';
import { Input } from '@myfinances/components/input';
import { Text } from '@myfinances/components/text';
import { theme } from '@myfinances/components/theme';
import { View } from '@myfinances/components/view';
import * as monthUtils from '@myfinances/core/shared/months';
import type { TransactionEntity } from '@myfinances/core/types/models';

import { FinancialText } from '#components/FinancialText';
import { mobileFieldStyle } from '#components/mobile/MobileForms';
import { PrivacyFilter } from '#components/PrivacyFilter';
import { useAccountBalanceSummary } from '#hooks/useAccountBalanceSummary';
import { useDateFormat } from '#hooks/useDateFormat';
import { useFormat } from '#hooks/useFormat';
import { useMoneyInput } from '#hooks/useMoneyInput';
import { useNavigate } from '#hooks/useNavigate';
import { formatAccountAmount } from '#util/formatAccountAmount';

import { findDifferenceCandidates } from './differenceCandidates';
import { cardStyle, formatDay } from './styles';

// Compares the balance of the home screen with what the banks add up to.
export function BalanceCheck({
  accountIds,
  transactions,
}: {
  // The accounts that make up the balance of the home screen.
  accountIds: ReadonlySet<string>;
  transactions: readonly TransactionEntity[];
}) {
  const { t } = useTranslation();
  const format = useFormat();
  const navigate = useNavigate();
  const dateFormat = useDateFormat();
  const { cleared: balance } = useAccountBalanceSummary(
    monthUtils.currentMonth(),
  );
  const [bankValue, setBankValue] = useState('');
  const bankInput = useMoneyInput(bankValue, setBankValue);

  const typed = bankValue.trim() ? format.fromEdit(bankValue) : null;
  const difference = balance != null && typed != null ? typed - balance : null;
  const candidates =
    difference == null
      ? []
      : findDifferenceCandidates(transactions, accountIds, difference);

  return (
    <View style={cardStyle}>
      <Text style={{ fontWeight: 700 }}>
        <Trans>Conferir saldo</Trans>
      </Text>
      {balance != null && (
        <>
          <Text style={{ color: theme.pageTextSubdued }}>
            <Trans>Saldo no app</Trans>:{' '}
            <PrivacyFilter>
              <FinancialText>
                {formatAccountAmount(balance, format)}
              </FinancialText>
            </PrivacyFilter>
          </Text>
          <Text>
            <Trans>Saldo total nos bancos</Trans>
          </Text>
          <Input
            aria-label={t('Saldo total nos bancos')}
            {...bankInput}
            style={mobileFieldStyle}
          />
        </>
      )}
      {difference != null && (
        <Text
          role="status"
          style={{
            fontWeight: 700,
            color: difference === 0 ? theme.noticeText : theme.errorText,
          }}
        >
          {difference === 0
            ? t('Os saldos conferem')
            : t('Diferença de {{amount}}', {
                amount: formatAccountAmount(difference, format),
              })}
        </Text>
      )}
      {candidates.length > 0 && (
        <Text style={{ color: theme.pageTextSubdued, fontSize: 12 }}>
          <Trans>Podem explicar a diferença:</Trans>
        </Text>
      )}
      {candidates.map(item => (
        <Button
          key={item.id}
          onPress={() => void navigate(`/transactions/${item.id}`)}
          style={{ minHeight: 40 }}
        >
          {[
            formatDay(item.date, dateFormat),
            item.notes,
            formatAccountAmount(item.amount, format),
          ]
            .filter(Boolean)
            .join(' · ')}
        </Button>
      ))}
    </View>
  );
}
