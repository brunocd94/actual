import { useEffect, useState } from 'react';
import { Trans, useTranslation } from 'react-i18next';

import { Button } from '@actual-app/components/button';
import { Text } from '@actual-app/components/text';
import { theme } from '@actual-app/components/theme';
import { View } from '@actual-app/components/view';
import { q } from '@actual-app/core/shared/query';
import type {
  ScheduleEntity,
  TransactionEntity,
} from '@actual-app/core/types/models';

import { findTransactionInconsistencies } from '#components/mobile/insights/helpers';
import { MobileBackButton } from '#components/mobile/MobileBackButton';
import { MobilePageHeader, Page } from '#components/Page';
import { useAccounts } from '#hooks/useAccounts';
import { useNavigate } from '#hooks/useNavigate';
import { aqlQuery } from '#queries/aqlQuery';

export function DiagnosticsPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { data: accounts = [] } = useAccounts();
  const [transactions, setTransactions] = useState<TransactionEntity[]>([]);
  const [schedules, setSchedules] = useState<ScheduleEntity[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    void Promise.all([
      aqlQuery(q('transactions').select('*')),
      aqlQuery(q('schedules').select('*')),
    ]).then(([transactionResult, scheduleResult]) => {
      if (!cancelled) {
        setTransactions((transactionResult.data as TransactionEntity[]) ?? []);
        setSchedules((scheduleResult.data as ScheduleEntity[]) ?? []);
        setIsLoading(false);
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const findings = findTransactionInconsistencies(
    transactions,
    accounts,
    schedules,
  );
  const high = findings.filter(item => item.severity === 'high');
  const medium = findings.filter(item => item.severity === 'medium');
  const low = findings.filter(item => item.severity === 'low');

  return (
    <Page
      header={
        <MobilePageHeader
          title={t('Análise de inconsistências')}
          leftContent={<MobileBackButton onPress={() => navigate(-1)} />}
        />
      }
      padding={0}
    >
      <View style={{ flex: 1, gap: 12, padding: 12 }}>
        {isLoading ? (
          <Text style={{ color: theme.pageTextSubdued }}>
            <Trans>Loading...</Trans>
          </Text>
        ) : findings.length === 0 ? (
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
            <Text style={{ fontWeight: 700 }}>
              <Trans>Nenhuma inconsistência encontrada</Trans>
            </Text>
          </View>
        ) : (
          <>
            {[...high, ...medium, ...low].map(finding => (
              <View
                key={finding.id}
                style={{
                  gap: 4,
                  padding: 12,
                  borderLeftWidth: 4,
                  borderLeftColor:
                    finding.severity === 'high'
                      ? theme.error
                      : finding.severity === 'medium'
                        ? theme.warning
                        : theme.info,
                  borderWidth: 1,
                  borderColor: theme.settingsCardBorder,
                  borderRadius: 12,
                  backgroundColor: theme.settingsCardBackground,
                }}
              >
                <Text style={{ fontWeight: 700 }}>{finding.title}</Text>
                <Text style={{ color: theme.pageTextSubdued, fontSize: 12 }}>
                  {finding.description}
                </Text>
                {finding.transactionId && (
                  <Button
                    variant="bare"
                    onPress={() =>
                      void navigate(
                        `/accounts/all?transaction=${finding.transactionId}`,
                      )
                    }
                    style={{ alignSelf: 'flex-start', minHeight: 36 }}
                  >
                    <Trans>Ver lançamento</Trans>
                  </Button>
                )}
              </View>
            ))}
          </>
        )}
      </View>
    </Page>
  );
}
