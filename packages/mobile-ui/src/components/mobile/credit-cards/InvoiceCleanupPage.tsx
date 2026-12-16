import { useEffect, useMemo, useState } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import { useParams } from 'react-router';

import { Button } from '@actual-app/components/button';
import { Text } from '@actual-app/components/text';
import { theme } from '@actual-app/components/theme';
import { View } from '@actual-app/components/view';
import { send } from '@actual-app/core/platform/client/connection';
import { q } from '@actual-app/core/shared/query';
import type {
  CreditCardInvoice,
  TransactionEntity,
} from '@actual-app/core/types/models';

import { MobileBackButton } from '#components/mobile/MobileBackButton';
import { MOBILE_NAV_HEIGHT } from '#components/mobile/MobileNavTabs';
import { MobilePageHeader, Page } from '#components/Page';
import { useCreditCardInvoices, useCreditCards } from '#credit-cards';
import { useNavigate } from '#hooks/useNavigate';
import { usePayees } from '#hooks/usePayees';
import { aqlQuery } from '#queries/aqlQuery';

export function getDuplicateInvoicePayments(
  transactions: readonly TransactionEntity[],
  transferPayeeIds: ReadonlySet<string>,
  invoices: readonly CreditCardInvoice[],
) {
  const payments = transactions.filter(
    transaction =>
      transaction.amount > 0 &&
      transaction.payee != null &&
      transferPayeeIds.has(transaction.payee),
  );
  return payments.filter(payment => {
    const invoice = invoices.find(
      item =>
        payment.date >= item.period_start && payment.date <= item.closing_date,
    );
    if (!invoice) {
      return false;
    }
    const samePeriodPayments = payments.filter(
      candidate =>
        candidate.date >= invoice.period_start &&
        candidate.date <= invoice.closing_date,
    );
    return samePeriodPayments.length > 1;
  });
}

export function InvoiceCleanupPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { cardId } = useParams<{ cardId: string }>();
  const { data: cards = [] } = useCreditCards();
  const { data: invoices = [] } = useCreditCardInvoices();
  const { data: payees = [] } = usePayees();
  const card = cards.find(item => item.id === cardId);
  const cardInvoices = invoices.filter(invoice => invoice.card_id === cardId);
  const transferPayeeIds = useMemo(
    () =>
      new Set(
        payees
          .filter(payee => payee.transfer_acct != null)
          .map(payee => payee.id),
      ),
    [payees],
  );
  const [transactions, setTransactions] = useState<TransactionEntity[]>([]);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!card?.card_account_id) {
      return;
    }
    let cancelled = false;
    void aqlQuery(
      q('transactions').filter({ account: card.card_account_id }).select('*'),
    ).then(result => {
      if (!cancelled) {
        setTransactions((result.data as TransactionEntity[]) ?? []);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [card?.card_account_id]);

  const suspects = getDuplicateInvoicePayments(
    transactions,
    transferPayeeIds,
    cardInvoices,
  );

  const toggleSelected = (id: string) => {
    setSelectedIds(current => {
      const next = new Set(current);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const removeSelected = async () => {
    if (selectedIds.size === 0) {
      return;
    }
    setIsSaving(true);
    try {
      await send('transactions-batch-update', {
        deleted: [...selectedIds].map(id => ({ id })),
      });
      setTransactions(current =>
        current.filter(transaction => !selectedIds.has(transaction.id)),
      );
      setSelectedIds(new Set());
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Page
      header={
        <MobilePageHeader
          title={
            card
              ? t('Limpar fatura - {{name}}', { name: card.name })
              : t('Limpar fatura')
          }
          leftContent={<MobileBackButton onPress={() => navigate(-1)} />}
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
        <View
          style={{
            padding: 14,
            borderWidth: 1,
            borderColor: theme.settingsCardBorder,
            borderRadius: 14,
            backgroundColor: theme.settingsCardBackground,
          }}
        >
          <Text style={{ fontWeight: 700 }}>
            <Trans>Diagnóstico da fatura</Trans>
          </Text>
          <Text
            style={{ color: theme.pageTextSubdued, fontSize: 13, marginTop: 4 }}
          >
            <Trans>
              Pagamentos positivos repetidos no mesmo período podem causar
              valores pagos incorretos.
            </Trans>
          </Text>
        </View>

        {suspects.length === 0 ? (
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
            <Text style={{ color: theme.pageTextSubdued, textAlign: 'center' }}>
              <Trans>Nenhum pagamento suspeito encontrado</Trans>
            </Text>
          </View>
        ) : (
          suspects.map(transaction => {
            const isSelected = selectedIds.has(transaction.id);
            return (
              <Button
                key={transaction.id}
                variant="bare"
                onPress={() => toggleSelected(transaction.id)}
                style={{
                  width: '100%',
                  minHeight: 64,
                  justifyContent: 'flex-start',
                  borderWidth: 1,
                  borderColor: isSelected
                    ? theme.accentBorder
                    : theme.settingsCardBorder,
                  borderRadius: 12,
                  backgroundColor: isSelected
                    ? theme.accentSubtle
                    : theme.settingsCardBackground,
                  padding: '8px 12px',
                }}
              >
                <View
                  style={{
                    width: 22,
                    height: 22,
                    alignItems: 'center',
                    justifyContent: 'center',
                    marginRight: 10,
                    borderWidth: 2,
                    borderColor: isSelected ? theme.accent : theme.tableBorder,
                    borderRadius: 6,
                    backgroundColor: isSelected ? theme.accent : 'transparent',
                  }}
                >
                  {isSelected ? '✓' : ''}
                </View>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={{ fontWeight: 700 }}>{transaction.date}</Text>
                  <Text style={{ color: theme.pageTextSubdued, fontSize: 12 }}>
                    {transaction.notes || t('Pagamento da fatura')}
                  </Text>
                </View>
              </Button>
            );
          })
        )}

        {suspects.length > 0 && (
          <Button
            variant="primary"
            isDisabled={isSaving || selectedIds.size === 0}
            onPress={() => void removeSelected()}
            style={{ minHeight: 48 }}
          >
            <Trans>Remover selecionados</Trans>
          </Button>
        )}
      </View>
    </Page>
  );
}
