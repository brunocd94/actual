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
import { getAccountGroups } from '#components/mobile/picker/accountGroups';
import { MobileSelect } from '#components/mobile/picker/MobileSelect';
import { PrivacyFilter } from '#components/PrivacyFilter';
import { useCreditCards } from '#credit-cards';
import { useDateFormat } from '#hooks/useDateFormat';
import { useFormat } from '#hooks/useFormat';
import { useMoneyInput } from '#hooks/useMoneyInput';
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
  const dateFormat = useDateFormat();
  const { data: cards = [] } = useCreditCards();
  const [accountId, setAccountId] = useState('');
  const [bankValue, setBankValue] = useState('');
  const bankInput = useMoneyInput(bankValue, setBankValue);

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
      <MobileSelect
        label={t('Conta a conferir')}
        placeholder={t('Select an account')}
        value={accountId}
        onChange={setAccountId}
        groups={getAccountGroups([...accounts], cards, {
          accounts: t('Accounts'),
          cards: t('Credit cards'),
        })}
      />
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
