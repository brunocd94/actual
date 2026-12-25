import { useMemo, useState } from 'react';
import { Trans, useTranslation } from 'react-i18next';

import { Button } from '@myfinances/components/button';
import { Text } from '@myfinances/components/text';
import { theme } from '@myfinances/components/theme';
import { View } from '@myfinances/components/view';
import * as monthUtils from '@myfinances/core/shared/months';
import { q } from '@myfinances/core/shared/query';
import type {
  ScheduleEntity,
  TransactionEntity,
} from '@myfinances/core/types/models';

import { MobileBackButton } from '#components/mobile/MobileBackButton';
import { mobileNavClearance } from '#components/mobile/MobileNavTabs';
import { MobilePageHeader, Page } from '#components/Page';
import { useCreditCardInvoices, useCreditCards } from '#credit-cards';
import { useAccounts } from '#hooks/useAccounts';
import { useCategories } from '#hooks/useCategories';
import { useDateFormat } from '#hooks/useDateFormat';
import { useFormat } from '#hooks/useFormat';
import { useNavigate } from '#hooks/useNavigate';
import { usePayees } from '#hooks/usePayees';
import { useQuery } from '#hooks/useQuery';
import { useSyncedPref } from '#hooks/useSyncedPref';
import { formatAccountAmount } from '#util/formatAccountAmount';

import { BalanceCheck } from './BalanceCheck';
import { DetectionGuide } from './DetectionGuide';
import { findInconsistencies } from './detectors';
import type { FindingGroup } from './detectors';
import { FindingCard } from './FindingCard';
import { cardStyle, formatDay } from './styles';

const PAGE_SIZE = 20;

function parseIgnored(value: string | undefined): string[] {
  try {
    const ids: unknown = JSON.parse(value || '[]');
    return Array.isArray(ids) ? ids.filter(id => typeof id === 'string') : [];
  } catch {
    return [];
  }
}

export function DiagnosticsPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const format = useFormat();
  const dateFormat = useDateFormat() || 'MM/dd/yyyy';
  const { data: accounts = [], isPending: accountsPending } = useAccounts();
  const { data: payees = [], isPending: payeesPending } = usePayees();
  const { data: categories, isPending: categoriesPending } = useCategories();
  const { data: cards = [] } = useCreditCards();
  const { data: invoices = [] } = useCreditCardInvoices();
  const [ignoredPref, setIgnoredPref] = useSyncedPref('diagnostics-ignored');
  const { data: transactionRows } = useQuery<TransactionEntity>(
    () => q('transactions').options({ splits: 'all' }).select('*'),
    [],
  );
  const { data: scheduleRows } = useQuery<ScheduleEntity>(
    () => q('schedules').select('*'),
    [],
  );
  const data = useMemo(
    () =>
      transactionRows && scheduleRows
        ? {
            transactions: [...transactionRows],
            schedules: [...scheduleRows],
          }
        : null,
    [transactionRows, scheduleRows],
  );
  const [group, setGroup] = useState<FindingGroup | 'all'>('all');
  const [showIgnored, setShowIgnored] = useState(false);
  const [limit, setLimit] = useState(PAGE_SIZE);

  const today = monthUtils.currentDay();
  const isLoading =
    !data || accountsPending || payeesPending || categoriesPending;
  const findings = useMemo(
    () =>
      isLoading
        ? []
        : findInconsistencies({
            transactions: data.transactions,
            schedules: data.schedules,
            accounts,
            payees,
            categories: categories?.list ?? [],
            cards,
            invoices,
            today,
            formatAmount: amount => formatAccountAmount(amount, format),
            formatDate: date => formatDay(date, dateFormat),
          }),
    [
      isLoading,
      data,
      accounts,
      payees,
      categories,
      cards,
      invoices,
      today,
      format,
      dateFormat,
    ],
  );

  const ignored = new Set(parseIgnored(ignoredPref));
  const active = findings.filter(finding => !ignored.has(finding.id));
  const dismissed = findings.filter(finding => ignored.has(finding.id));
  const listed = (showIgnored ? dismissed : active).filter(
    finding => group === 'all' || finding.group === group,
  );
  const tabs: Array<{ id: FindingGroup | 'all'; label: string }> = [
    { id: 'all', label: t('Tudo') },
    { id: 'totals', label: t('Saldos') },
    { id: 'duplicates', label: t('Duplicados') },
    { id: 'transfers', label: t('Transferências') },
    { id: 'other', label: t('Outros') },
  ];
  const cardAccounts = new Set(cards.map(card => card.card_account_id));

  function toggleIgnored(id: string) {
    const next = new Set(ignored);
    if (!next.delete(id)) {
      next.add(id);
    }
    setIgnoredPref(JSON.stringify([...next]));
  }

  return (
    <Page
      header={
        <MobilePageHeader
          title={t('Inconsistências')}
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
        {isLoading ? (
          <Text style={{ color: theme.pageTextSubdued }}>
            <Trans>Loading...</Trans>
          </Text>
        ) : (
          <>
            <DetectionGuide />
            <BalanceCheck
              accountIds={
                new Set(
                  accounts
                    .filter(
                      account =>
                        !account.closed &&
                        !!account.include_in_total &&
                        !cardAccounts.has(account.id),
                    )
                    .map(account => account.id),
                )
              }
              transactions={data.transactions}
            />
            <View
              style={{
                flexDirection: 'row',
                flexWrap: 'wrap',
                flexShrink: 0,
                gap: 6,
              }}
            >
              {tabs.map(tab => {
                const count = (showIgnored ? dismissed : active).filter(
                  finding => tab.id === 'all' || finding.group === tab.id,
                ).length;
                return (
                  <Button
                    key={tab.id}
                    variant={group === tab.id ? 'primary' : 'normal'}
                    aria-pressed={group === tab.id}
                    onPress={() => {
                      setGroup(tab.id);
                      setLimit(PAGE_SIZE);
                    }}
                    style={{ minHeight: 36 }}
                  >
                    {tab.label} ({count})
                  </Button>
                );
              })}
            </View>
            {listed.length === 0 && (
              <View style={{ ...cardStyle, alignItems: 'center' }}>
                <Text style={{ fontWeight: 700 }}>
                  <Trans>Nenhuma inconsistência encontrada</Trans>
                </Text>
              </View>
            )}
            {listed.slice(0, limit).map(finding => (
              <FindingCard
                key={finding.id}
                finding={finding}
                isIgnored={ignored.has(finding.id)}
                onToggleIgnored={() => toggleIgnored(finding.id)}
                describeEntry={id => {
                  const entry = data?.transactions.find(item => item.id === id);
                  return entry
                    ? `${monthUtils.format(entry.date, dateFormat)} · ${format(entry.amount, 'financial')}`
                    : '';
                }}
              />
            ))}
            {listed.length > limit && (
              <Button onPress={() => setLimit(limit + PAGE_SIZE)}>
                <Trans>Mostrar mais</Trans>
              </Button>
            )}
            {(dismissed.length > 0 || showIgnored) && (
              <Button
                variant="bare"
                onPress={() => setShowIgnored(value => !value)}
              >
                {showIgnored ? (
                  <Trans>Voltar aos avisos ativos</Trans>
                ) : (
                  <Trans>Ver ignorados ({{ count: dismissed.length }})</Trans>
                )}
              </Button>
            )}
          </>
        )}
      </View>
    </Page>
  );
}
