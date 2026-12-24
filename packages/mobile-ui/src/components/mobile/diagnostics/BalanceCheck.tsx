import { useState } from 'react';
import { Trans, useTranslation } from 'react-i18next';

import { Button } from '@myfinances/components/button';
import { Input } from '@myfinances/components/input';
import { Text } from '@myfinances/components/text';
import { theme } from '@myfinances/components/theme';
import { View } from '@myfinances/components/view';
import type {
  AccountEntity,
  TransactionEntity,
} from '@myfinances/core/types/models';

import { FinancialText } from '#components/FinancialText';
import { mobileFieldStyle } from '#components/mobile/MobileForms';
import { PrivacyFilter } from '#components/PrivacyFilter';
import { useDateFormat } from '#hooks/useDateFormat';
import { useFormat } from '#hooks/useFormat';
import { useNavigate } from '#hooks/useNavigate';
import { formatAccountAmount } from '#util/formatAccountAmount';

import { findDifferenceCandidates } from './differenceCandidates';
import { cardStyle, formatDay } from './styles';

// Compares what the app holds with the balance the person reads at the bank.
export function BalanceCheck({
  accounts,
  balances,
  transactions,
}: {
  accounts: readonly AccountEntity[];
  balances: ReadonlyMap<string, number>;
  transactions: readonly TransactionEntity[];
}) {
  const { t } = useTranslation();
  const format = useFormat();
  const navigate = useNavigate();
  const dateFormat = useDateFormat() || 'MM/dd/yyyy';
  const [accountId, setAccountId] = useState('');
  const [bankValue, setBankValue] = useState('');

  const account = accounts.find(item => item.id === accountId);
  const balance = balances.get(accountId) ?? 0;
  const typed = bankValue.trim() ? format.fromEdit(bankValue) : null;
  const difference = account && typed != null ? typed - balance : null;
  const candidates =
    difference == null
      ? []
      : findDifferenceCandidates(transactions, accountId, difference);

  return (
    <View style={cardStyle}>
      <Text style={{ fontWeight: 700 }}>
        <Trans>Conferir saldo</Trans>
      </Text>
      <select
        aria-label={t('Conta a conferir')}
        value={accountId}
        onChange={event => setAccountId(event.currentTarget.value)}
        style={mobileFieldStyle}
      >
        <option value="">
          <Trans>Select an account</Trans>
        </option>
        {accounts.map(item => (
          <option key={item.id} value={item.id}>
            {item.name}
          </option>
        ))}
      </select>
      {account && (
        <>
          <Text style={{ color: theme.pageTextSubdued }}>
            <Trans>Saldo no app</Trans>:{' '}
            <PrivacyFilter>
              <FinancialText>
                {formatAccountAmount(balance, format)}
              </FinancialText>
            </PrivacyFilter>
          </Text>
          <Input
            aria-label={t('Saldo no banco')}
            placeholder={t('Saldo no banco')}
            inputMode="decimal"
            value={bankValue}
            onChangeValue={setBankValue}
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
