import { useMemo } from 'react';
import { Trans, useTranslation } from 'react-i18next';

import { Button } from '@actual-app/components/button';
import { Text } from '@actual-app/components/text';
import { theme } from '@actual-app/components/theme';
import { View } from '@actual-app/components/view';
import { q } from '@actual-app/core/shared/query';
import { getScheduledAmount } from '@actual-app/core/shared/schedules';
import type { ScheduleEntity } from '@actual-app/core/types/models';

import { MobileBackButton } from '#components/mobile/MobileBackButton';
import { MOBILE_NAV_HEIGHT } from '#components/mobile/MobileNavTabs';
import { MobilePageHeader, Page } from '#components/Page';
import { useAccounts } from '#hooks/useAccounts';
import { useFormat } from '#hooks/useFormat';
import { useNavigate } from '#hooks/useNavigate';
import { usePayees } from '#hooks/usePayees';
import { useSchedules } from '#hooks/useSchedules';
import { formatAccountAmount } from '#util/formatAccountAmount';

export function getRecurringTransfers(
  schedules: readonly ScheduleEntity[],
  transferPayeeIds: ReadonlySet<string>,
) {
  return schedules
    .filter(
      schedule =>
        !schedule.completed &&
        !schedule.tombstone &&
        transferPayeeIds.has(schedule._payee),
    )
    .sort((left, right) =>
      (left.next_date ?? '').localeCompare(right.next_date ?? ''),
    );
}

export function RecurringTransfersPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const format = useFormat();
  const schedulesQuery = useMemo(() => q('schedules').select('*'), []);
  const { schedules, statuses, isLoading } = useSchedules({
    query: schedulesQuery,
  });
  const { data: accounts = [] } = useAccounts();
  const { data: payees = [] } = usePayees();
  const transferPayeeIds = useMemo(
    () =>
      new Set(
        payees
          .filter(payee => payee.transfer_acct != null)
          .map(payee => payee.id),
      ),
    [payees],
  );
  const recurringTransfers = getRecurringTransfers(schedules, transferPayeeIds);

  return (
    <Page
      header={
        <MobilePageHeader
          title={t('Transferências recorrentes')}
          leftContent={<MobileBackButton onPress={() => navigate(-1)} />}
          rightContent={
            <Button
              variant="bare"
              aria-label={t('Add recurring transfer')}
              onPress={() => void navigate('/schedules/new')}
              style={{ width: 44, height: 44 }}
            >
              +
            </Button>
          }
        />
      }
      padding={0}
    >
      <View
        style={{
          flex: 1,
          gap: 12,
          padding: 12,
          paddingBottom: MOBILE_NAV_HEIGHT,
        }}
      >
        {isLoading ? (
          <Text style={{ color: theme.pageTextSubdued }}>
            <Trans>Loading...</Trans>
          </Text>
        ) : recurringTransfers.length === 0 ? (
          <View
            style={{
              alignItems: 'center',
              gap: 12,
              padding: 24,
              borderWidth: 1,
              borderColor: theme.settingsCardBorder,
              borderRadius: 14,
              backgroundColor: theme.settingsCardBackground,
            }}
          >
            <Text style={{ textAlign: 'center', color: theme.pageTextSubdued }}>
              <Trans>Nenhuma transferência recorrente cadastrada</Trans>
            </Text>
            <Button
              variant="primary"
              onPress={() => void navigate('/schedules/new')}
              style={{ minHeight: 44 }}
            >
              <Trans>Add schedule</Trans>
            </Button>
          </View>
        ) : (
          recurringTransfers.map(schedule => {
            const payee = payees.find(item => item.id === schedule._payee);
            const source = accounts.find(
              account => account.id === schedule._account,
            );
            const destination = payee?.transfer_acct
              ? accounts.find(account => account.id === payee.transfer_acct)
              : undefined;
            const amount = Math.abs(getScheduledAmount(schedule._amount));
            const status = statuses.get(schedule.id) ?? 'scheduled';

            return (
              <Button
                key={schedule.id}
                variant="bare"
                onPress={() => void navigate(`/schedules/${schedule.id}`)}
                style={{
                  width: '100%',
                  minHeight: 82,
                  justifyContent: 'space-between',
                  borderWidth: 1,
                  borderColor: theme.settingsCardBorder,
                  borderRadius: 12,
                  backgroundColor: theme.settingsCardBackground,
                  padding: '10px 12px',
                }}
              >
                <View style={{ flex: 1, gap: 3 }}>
                  <Text style={{ fontWeight: 700 }}>
                    {source?.name ?? t('Origem')} →{' '}
                    {destination?.name ?? t('Destino')}
                  </Text>
                  <Text style={{ color: theme.pageTextSubdued, fontSize: 12 }}>
                    {schedule.name || t('Transferência recorrente')} ·{' '}
                    {schedule.next_date}
                  </Text>
                </View>
                <View style={{ alignItems: 'flex-end', gap: 3 }}>
                  <Text style={{ fontWeight: 700 }}>
                    {formatAccountAmount(amount, format)}
                  </Text>
                  <Text style={{ color: theme.pageTextSubdued, fontSize: 11 }}>
                    {status}
                  </Text>
                </View>
              </Button>
            );
          })
        )}
      </View>
    </Page>
  );
}
