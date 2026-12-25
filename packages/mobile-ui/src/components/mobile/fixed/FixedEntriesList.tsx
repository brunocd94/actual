import { useMemo } from 'react';
import { Trans, useTranslation } from 'react-i18next';

import { Button } from '@myfinances/components/button';
import { Text } from '@myfinances/components/text';
import { theme } from '@myfinances/components/theme';
import { View } from '@myfinances/components/view';
import * as monthUtils from '@myfinances/core/shared/months';
import { q } from '@myfinances/core/shared/query';
import { getScheduledAmount } from '@myfinances/core/shared/schedules';
import type { ScheduleStatusType } from '@myfinances/core/shared/schedules';
import type { ScheduleEntity } from '@myfinances/core/types/models';

import { FinancialText } from '#components/FinancialText';
import { PrivacyFilter } from '#components/PrivacyFilter';
import { useAccounts } from '#hooks/useAccounts';
import { useCategories } from '#hooks/useCategories';
import { useDateFormat } from '#hooks/useDateFormat';
import { useFormat } from '#hooks/useFormat';
import { useNavigate } from '#hooks/useNavigate';
import { usePayees } from '#hooks/usePayees';
import { useSchedules } from '#hooks/useSchedules';
import {
  getFixedEntryType,
  getFixedSchedules,
  getMonthlyAmount,
} from '#util/fixedEntries';
import type { FixedEntryType } from '#util/fixedEntries';
import { formatAccountAmount } from '#util/formatAccountAmount';

import { useConfirmFixedEntry } from './useConfirmFixedEntry';

export function FixedEntriesList({
  type,
  accountId,
}: {
  type: FixedEntryType;
  accountId?: string;
}) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const format = useFormat();
  // Due dates have no time of day, even when the preferred format shows it.
  const dateFormat = (useDateFormat() || 'MM/dd/yyyy').split(' ')[0];
  const schedulesQuery = useMemo(() => q('schedules').select('*'), []);
  const { schedules, statuses, isLoading } = useSchedules({
    query: schedulesQuery,
  });
  const { data: accounts = [] } = useAccounts();
  const { data: payees = [] } = usePayees();
  const { data: { list: categories } = { list: [] } } = useCategories();
  const { confirm, isConfirming } = useConfirmFixedEntry();

  const entries = getFixedSchedules(schedules).filter(
    schedule =>
      getFixedEntryType(schedule, payees) === type &&
      (!accountId || schedule._account === accountId),
  );
  const monthlyTotal = entries.reduce(
    (total, schedule) => total + getMonthlyAmount(schedule),
    0,
  );

  function onAdd() {
    const params = new URLSearchParams({ type });
    if (accountId) {
      params.set('account', accountId);
    }
    void navigate(`/fixed/new?${params.toString()}`);
  }

  function getTitle(schedule: ScheduleEntity) {
    const payee = payees.find(item => item.id === schedule._payee);
    return schedule.name || payee?.name || t('Lançamento fixo');
  }

  function getCategoryName(schedule: ScheduleEntity) {
    const action = schedule._actions?.find(
      item => item.op === 'set' && item.field === 'category',
    );
    return categories.find(item => item.id === action?.value)?.name;
  }

  function getAccountLabel(schedule: ScheduleEntity) {
    const source = accounts.find(item => item.id === schedule._account);
    if (type !== 'transfer') {
      return source?.name ?? '';
    }
    const payee = payees.find(item => item.id === schedule._payee);
    const destination = accounts.find(item => item.id === payee?.transfer_acct);
    return `${source?.name ?? t('Origem')} → ${destination?.name ?? t('Destino')}`;
  }

  if (isLoading) {
    return (
      <Text style={{ color: theme.pageTextSubdued }}>
        <Trans>Loading...</Trans>
      </Text>
    );
  }

  return (
    <View style={{ flexShrink: 0, gap: 12 }}>
      <View
        style={{
          alignItems: 'center',
          gap: 4,
          padding: 16,
          borderWidth: 1,
          borderColor: theme.settingsCardBorder,
          borderRadius: 14,
          backgroundColor: theme.settingsCardBackground,
        }}
      >
        <Text style={{ color: theme.pageTextSubdued }}>
          <Trans>Comprometimento mensal estimado</Trans>
        </Text>
        <PrivacyFilter>
          <FinancialText
            style={{
              fontSize: 24,
              fontWeight: 700,
              color:
                type === 'income'
                  ? theme.reportsNumberPositive
                  : type === 'expense'
                    ? theme.reportsNumberNegative
                    : theme.pageText,
            }}
          >
            {formatAccountAmount(monthlyTotal, format)}
          </FinancialText>
        </PrivacyFilter>
      </View>

      <Button variant="primary" onPress={onAdd} style={{ minHeight: 44 }}>
        <Trans>Novo lançamento fixo</Trans>
      </Button>

      {entries.length === 0 ? (
        <Text style={{ color: theme.pageTextSubdued, textAlign: 'center' }}>
          <Trans>Nenhum lançamento fixo cadastrado</Trans>
        </Text>
      ) : (
        entries.map(schedule => {
          const status = statuses.get(schedule.id) ?? 'scheduled';
          return (
            <View
              key={schedule.id}
              data-testid="fixed-entry"
              style={{
                gap: 8,
                padding: 12,
                borderWidth: 1,
                borderColor: theme.settingsCardBorder,
                borderRadius: 12,
                backgroundColor: theme.settingsCardBackground,
              }}
            >
              <Button
                variant="bare"
                onPress={() => void navigate(`/fixed/${schedule.id}`)}
                style={{
                  width: '100%',
                  padding: '0 2px',
                  justifyContent: 'space-between',
                  textAlign: 'left',
                  gap: 8,
                }}
              >
                <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
                  <Text style={{ fontWeight: 700 }}>{getTitle(schedule)}</Text>
                  <Text style={{ color: theme.pageTextSubdued, fontSize: 12 }}>
                    {[getAccountLabel(schedule), getCategoryName(schedule)]
                      .filter(Boolean)
                      .join(' · ')}
                  </Text>
                  <Text style={{ color: theme.pageTextSubdued, fontSize: 12 }}>
                    <FrequencyLabel schedule={schedule} /> ·{' '}
                    {schedule.next_date
                      ? monthUtils.format(schedule.next_date, dateFormat)
                      : ''}
                  </Text>
                </View>
                <View style={{ alignItems: 'flex-end', gap: 3 }}>
                  <PrivacyFilter>
                    <FinancialText style={{ fontWeight: 700 }}>
                      {formatAccountAmount(
                        Math.abs(getScheduledAmount(schedule._amount)),
                        format,
                      )}
                    </FinancialText>
                  </PrivacyFilter>
                  <Text
                    style={{
                      fontSize: 11,
                      color:
                        status === 'missed'
                          ? theme.errorText
                          : theme.pageTextSubdued,
                    }}
                  >
                    <StatusLabel status={status} />
                  </Text>
                </View>
              </Button>
              <Button
                variant="normal"
                isDisabled={isConfirming || status === 'paid'}
                onPress={() => void confirm(schedule)}
                style={{
                  alignSelf: 'flex-end',
                  minHeight: 32,
                  padding: '2px 14px',
                  fontSize: 12,
                }}
              >
                <Trans>Efetivar</Trans>
              </Button>
            </View>
          );
        })
      )}
    </View>
  );
}

function FrequencyLabel({ schedule }: { schedule: ScheduleEntity }) {
  const date = schedule._date;
  const frequency = typeof date === 'object' ? date?.frequency : null;
  switch (frequency) {
    case 'daily':
      return <Trans>Diário</Trans>;
    case 'weekly':
      return <Trans>Semanal</Trans>;
    case 'yearly':
      return <Trans>Anual</Trans>;
    default:
      return <Trans>Mensal</Trans>;
  }
}

function StatusLabel({ status }: { status: ScheduleStatusType }) {
  switch (status) {
    case 'missed':
      return <Trans>Atrasada</Trans>;
    case 'due':
      return <Trans>Vence hoje</Trans>;
    case 'paid':
      return <Trans>Efetivada</Trans>;
    default:
      return <Trans>Prevista</Trans>;
  }
}
