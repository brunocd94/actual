import { useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import {
  Modal as AriaModal,
  Dialog,
  DropIndicator,
  GridList,
  GridListItem,
  ModalOverlay,
  useDragAndDrop,
} from 'react-aria-components';
import { Trans, useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router';

import { css } from '@emotion/css';
import { Button } from '@myfinances/components/button';
import {
  ColorPicker,
  LEGACY_CHART_COLORS,
} from '@myfinances/components/color-picker';
import { SvgAdd, SvgCreditCard } from '@myfinances/components/icons/v1';
import { Input } from '@myfinances/components/input';
import { styles } from '@myfinances/components/styles';
import { Text } from '@myfinances/components/text';
import { theme } from '@myfinances/components/theme';
import { radius, spacing } from '@myfinances/components/tokens';
import { View } from '@myfinances/components/view';
import * as monthUtils from '@myfinances/core/shared/months';
import { q } from '@myfinances/core/shared/query';
import {
  integerToAmount,
  integerToCurrencyWithDecimal,
} from '@myfinances/core/shared/util';
import type {
  AccountEntity,
  CreditCardEntity,
  CreditCardInvoice,
} from '@myfinances/core/types/models';

import { MODAL_Z_INDEX } from '#components/common/Modal';
import { AdjustAmountDialog } from '#components/mobile/AdjustAmountDialog';
import { MobileBackButton } from '#components/mobile/MobileBackButton';
import { FieldLabel, mobileFieldStyle } from '#components/mobile/MobileForms';
import { MobileMonthPicker } from '#components/mobile/MobileMonthPicker';
import { getAccountGroups } from '#components/mobile/picker/accountGroups';
import { MobileSelect } from '#components/mobile/picker/MobileSelect';
import { SwipeToEdit } from '#components/mobile/SwipeToEdit';
import type { SwipeHandle } from '#components/mobile/SwipeToEdit';
import { formatInvoiceDateBR } from '#components/mobile/transactions/installments';
import { MobilePageHeader, Page } from '#components/Page';
import {
  useAdjustInvoiceMutation,
  useCreditCardInvoices,
  useCreditCards,
  useCreditCardUsedLimits,
  useDeleteCreditCardMutation,
  useSaveCreditCardMutation,
} from '#credit-cards';
import { useAccounts } from '#hooks/useAccounts';
import { useFormat } from '#hooks/useFormat';
import { useLocalPref } from '#hooks/useLocalPref';
import { useMoneyInput } from '#hooks/useMoneyInput';
import { useNavigate } from '#hooks/useNavigate';
import { useQuickStatus } from '#hooks/useQuickStatus';
import { useSchedules } from '#hooks/useSchedules';
import { useSelectedMonth } from '#hooks/useSelectedMonth';
import { pushModal } from '#modals/modalsSlice';
import { useDispatch } from '#redux';
import { getFixedSchedules } from '#util/fixedEntries';
import { formatAccountAmount } from '#util/formatAccountAmount';
import { getDueInvoicePath } from '#util/invoicePath';

type CreditCardEditorState = CreditCardEntity | null | 'new';

export const CREDIT_CARD_BRANDS = [
  'Visa',
  'Mastercard',
  'Elo',
  'Hipercard',
  'American Express',
  'Diners Club',
  'Aura',
  'Cabal',
  'Discover',
] as const;

export function MobileCreditCardsPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const { data: cards = [] } = useCreditCards();
  const { data: invoices = [] } = useCreditCardInvoices();
  const { data: accounts = [] } = useAccounts();
  const [editor, setEditor] = useState<CreditCardEditorState>(null);
  const [errorMessage, setErrorMessage] = useState('');
  const { showSuccess, showError } = useQuickStatus();
  const schedulesQuery = useMemo(() => q('schedules').select('*'), []);
  const { schedules } = useSchedules({ query: schedulesQuery });
  // Set when arriving from the invoice totals of the home screen.
  const [searchParams] = useSearchParams();
  const linkedMonth = searchParams.get('month');
  const [selectedMonth, setSelectedMonth] = useSelectedMonth();
  const { mutateAsync: saveCreditCard, isPending: isSaving } =
    useSaveCreditCardMutation();
  const { mutateAsync: deleteCreditCard } = useDeleteCreditCardMutation();
  const format = useFormat();
  const { mutateAsync: adjustInvoice } = useAdjustInvoiceMutation();
  const { data: usedLimits = {} } = useCreditCardUsedLimits();

  const activeCards = cards.filter(card => !card.tombstone);
  const [cardOrder = [], setCardOrder] = useLocalPref('ui.creditCardOrder');
  const orderedCards = [...activeCards].sort((a, b) => {
    const indexA = cardOrder.indexOf(a.id);
    const indexB = cardOrder.indexOf(b.id);
    return (indexA < 0 ? Infinity : indexA) - (indexB < 0 ? Infinity : indexB);
  });
  const { dragAndDropHooks } = useDragAndDrop({
    getItems: keys => [...keys].map(key => ({ 'text/plain': String(key) })),
    renderDropIndicator: target => (
      <DropIndicator
        target={target}
        className={css({
          '&[data-drop-target]': {
            height: 4,
            backgroundColor: theme.tableBorderSeparator,
            borderRadius: 4,
          },
        })}
      />
    ),
    onReorder: event => {
      const [key] = event.keys;
      const id = String(key);
      const targetId = String(event.target.key);
      if (id === targetId) return;
      const order = orderedCards
        .map(card => card.id)
        .filter(item => item !== id);
      const targetIndex = order.indexOf(targetId);
      if (targetIndex === -1) {
        throw new Error(`Credit card ${targetId} was not found`);
      }
      order.splice(
        targetIndex + (event.target.dropPosition === 'after' ? 1 : 0),
        0,
        id,
      );
      setCardOrder(order);
    },
  });
  const cardAccountIds = useMemo(
    () => new Set(cards.map(card => card.card_account_id).filter(Boolean)),
    [cards],
  );
  const paymentAccounts = accounts.filter(
    account =>
      account.closed === 0 &&
      account.offbudget === 0 &&
      !cardAccountIds.has(account.id),
  );

  async function onSave(values: {
    name: string;
    institution: string;
    accountId: string;
    limitAmount: number;
    closingDay: number;
    dueDay: number;
    brand: string;
    color: string;
  }) {
    try {
      await saveCreditCard({
        ...(editor && editor !== 'new' && { id: editor.id }),
        ...values,
      });
      setEditor(null);
      setErrorMessage('');
      showSuccess(t('Cartão salvo com sucesso'));
    } catch (error) {
      console.error('Unable to save credit card:', error);
      setErrorMessage(t('Could not save this credit card. Please try again.'));
      showError(t('Não foi possível salvar o cartão'), {
        expected: t('o cartão ser gravado com os dados informados.'),
        error,
      });
    }
  }

  function getDeleteWarning(card: CreditCardEntity) {
    const question = t('Are you sure you want to delete this credit card?');
    const linked = getFixedSchedules(schedules).filter(
      schedule => schedule._account === card.card_account_id,
    ).length;
    return linked === 0
      ? question
      : `${question} ${t(
          'Ele tem {{count}} lançamento(s) fixo(s), que continuam cadastrados, e o que está em aberto sai dos totais.',
          { count: linked },
        )}`;
  }

  function onDelete(card: CreditCardEntity) {
    dispatch(
      pushModal({
        modal: {
          name: 'confirm-delete',
          options: {
            message: getDeleteWarning(card),
            onConfirm: () => {
              void deleteCreditCard({ id: card.id }).then(
                () => {
                  setEditor(null);
                  showSuccess(t('Cartão excluído com sucesso'));
                },
                error => {
                  console.error('Unable to delete credit card:', error);
                  setErrorMessage(
                    t('Could not delete this credit card. Please try again.'),
                  );
                  showError(t('Não foi possível excluir o cartão'), {
                    expected: t('o cartão ser excluído.'),
                    error,
                  });
                },
              );
            },
          },
        },
      }),
    );
  }

  return (
    <Page
      padding={0}
      header={
        <MobilePageHeader
          title={t('Credit cards')}
          leftContent={<MobileBackButton onPress={() => navigate(-1)} />}
          rightContent={
            <Button
              variant="bare"
              aria-label={t('Add credit card')}
              style={{ margin: 8 }}
              onPress={() => {
                setErrorMessage('');
                setEditor('new');
              }}
            >
              <SvgAdd width={20} height={20} />
            </Button>
          }
        />
      }
    >
      <View
        style={{
          flex: 1,
          minHeight: 0,
          overflowY: 'auto',
          padding: `${spacing.md}px ${spacing.md}px 100px`,
        }}
      >
        <View
          role="group"
          aria-label={t('Invoice month')}
          style={{
            // Without this the list squeezes the month over the first card.
            flexShrink: 0,
            alignItems: 'center',
            gap: spacing.md,
            marginBottom: spacing.lg,
          }}
        >
          <MobileMonthPicker
            month={selectedMonth}
            onChange={setSelectedMonth}
          />
          {(() => {
            const monthInvoices = invoices.filter(invoice =>
              invoice.due_date.startsWith(selectedMonth),
            );
            const total = monthInvoices.reduce(
              (sum, invoice) => sum + invoice.remaining_amount,
              0,
            );
            const limit = activeCards.reduce(
              (sum, card) => sum + card.limit_amount,
              0,
            );
            // Everything bought and not yet paid, later invoices included.
            const used = activeCards.reduce(
              (sum, card) => sum + (usedLimits[card.id] ?? 0),
              0,
            );
            return (
              <View
                style={{
                  width: '100%',
                  gap: spacing.sm,
                  alignItems: 'center',
                }}
              >
                <CardsSummary cards={orderedCards} invoices={monthInvoices} />
                <View
                  style={{
                    width: '100%',
                    flexDirection: 'row',
                    justifyContent: 'space-around',
                  }}
                >
                  <View style={{ alignItems: 'center' }}>
                    <Text style={{ color: theme.pageTextLight }}>
                      <Trans>Limite disponível</Trans>
                    </Text>
                    <Text
                      style={{
                        fontWeight: 700,
                        color: theme.mobileContentText,
                      }}
                    >
                      {formatAccountAmount(Math.max(limit - used, 0), format)}
                    </Text>
                  </View>
                  <View
                    data-testid="cards-open-total"
                    style={{ alignItems: 'center' }}
                  >
                    <Text style={{ color: theme.pageTextLight }}>
                      <Trans>Total em aberto</Trans>
                    </Text>
                    <Text
                      style={{ fontWeight: 700, color: theme.mobileDebtText }}
                    >
                      {formatAccountAmount(used, format)}
                    </Text>
                  </View>
                  <View style={{ alignItems: 'center' }}>
                    <Text style={{ color: theme.pageTextLight }}>
                      <Trans>Fatura do mês</Trans>
                    </Text>
                    <Text
                      style={{
                        fontWeight: 700,
                        color: theme.mobileContentText,
                      }}
                    >
                      {formatAccountAmount(total, format)}
                    </Text>
                  </View>
                </View>
              </View>
            );
          })()}
        </View>
        {errorMessage && (
          <Text role="alert" style={{ color: theme.errorText }}>
            {errorMessage}
          </Text>
        )}
        {activeCards.length === 0 ? (
          <View
            style={{
              flex: 1,
              minHeight: 240,
              alignItems: 'center',
              justifyContent: 'center',
              gap: spacing.md,
              color: theme.pageTextLight,
            }}
          >
            <SvgCreditCard width={48} height={48} />
            <Text style={{ textAlign: 'center' }}>
              <Trans>Add your first credit card to track its invoice.</Trans>
            </Text>
            <Button variant="primary" onPress={() => setEditor('new')}>
              <Trans>Add credit card</Trans>
            </Button>
          </View>
        ) : (
          <GridList
            aria-label={t('Credit cards')}
            items={orderedCards}
            dragAndDropHooks={dragAndDropHooks}
            dependencies={[invoices, accounts, selectedMonth, usedLimits]}
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: spacing.md,
            }}
          >
            {card => {
              const paymentAccount = accounts.find(
                account => account.id === card.account_id,
              );
              return (
                <GridListItem key={card.id} id={card.id} textValue={card.name}>
                  <CreditCardRow
                    card={card}
                    invoices={invoices.filter(
                      invoice => invoice.card_id === card.id,
                    )}
                    selectedMonth={selectedMonth}
                    usedLimit={usedLimits[card.id] ?? 0}
                    paymentAccount={paymentAccount}
                    onOpen={() => {
                      if (card.card_account_id) {
                        void navigate(
                          linkedMonth
                            ? getDueInvoicePath(card, selectedMonth, invoices)
                            : `/accounts/${card.card_account_id}`,
                        );
                      }
                    }}
                    onEdit={() => {
                      setErrorMessage('');
                      setEditor(card);
                    }}
                    onRefund={() =>
                      navigate(
                        `/transactions/new?type=refund&card=${encodeURIComponent(card.id)}&notes=${encodeURIComponent(t('Estorno'))}`,
                      )
                    }
                    onAdjustInvoice={(invoice, amount) => {
                      void adjustInvoice({
                        cardId: card.id,
                        closingDate: invoice.closing_date,
                        amount,
                      }).then(
                        () => showSuccess(t('Fatura ajustada com sucesso')),
                        error => {
                          console.error('Unable to adjust invoice:', error);
                          showError(t('Não foi possível ajustar a fatura'), {
                            expected: t(
                              'a fatura passar a ter o valor informado.',
                            ),
                            error,
                          });
                        },
                      );
                    }}
                    onPayInvoice={amount => {
                      if (!paymentAccount || !card.card_account_id) {
                        setErrorMessage(
                          t('Select a payment account for this credit card.'),
                        );
                        return;
                      }
                      const params = new URLSearchParams({
                        type: 'transfer',
                        account: paymentAccount.id,
                        card: card.id,
                        amount: String(integerToAmount(amount)),
                      });
                      void navigate(`/transactions/new?${params.toString()}`);
                    }}
                  />
                </GridListItem>
              );
            }}
          </GridList>
        )}
      </View>

      {editor && (
        <CreditCardEditor
          card={editor === 'new' ? null : editor}
          accounts={paymentAccounts}
          isSaving={isSaving}
          onClose={() => {
            setEditor(null);
            setErrorMessage('');
          }}
          onDelete={editor === 'new' ? undefined : () => onDelete(editor)}
          onSave={onSave}
          errorMessage={errorMessage}
        />
      )}
    </Page>
  );
}

// One line for each card: how its invoice of the month stands.
function CardsSummary({
  cards,
  invoices,
}: {
  cards: CreditCardEntity[];
  invoices: CreditCardInvoice[];
}) {
  const { t } = useTranslation();
  const format = useFormat();
  const today = monthUtils.currentDay();

  function getStatus(invoice: CreditCardInvoice) {
    if (invoice.carried_out) {
      return { label: t('Paga em parte'), color: theme.warningText };
    }
    if (invoice.remaining_amount === 0) {
      return { label: t('Paga'), color: theme.reportsNumberPositive };
    }
    if (invoice.paid_amount > 0) {
      return { label: t('Paga em parte'), color: theme.warningText };
    }
    return {
      label: t('Não paga'),
      color:
        invoice.due_date < today
          ? theme.errorText
          : theme.reportsNumberNegative,
    };
  }

  if (cards.length === 0) {
    return null;
  }

  return (
    <View
      data-testid="cards-summary"
      style={{
        width: '100%',
        padding: `2px ${spacing.sm}px`,
        borderRadius: radius.sm,
        backgroundColor: theme.settingsCardBackground,
        border: `1px solid ${theme.settingsCardBorder}`,
      }}
    >
      {cards.map((card, index) => {
        const invoice = invoices.find(
          item => item.card_id === card.id && item.total_amount > 0,
        );
        const status = invoice && getStatus(invoice);
        return (
          <View
            key={card.id}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 6,
              minHeight: 32,
              fontSize: 12,
              ...(index > 0 && {
                borderTop: `1px solid ${theme.settingsCardBorder}`,
              }),
            }}
          >
            <Text
              style={{
                minWidth: 0,
                fontWeight: 700,
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
              }}
            >
              {card.name}
            </Text>
            {invoice && status ? (
              <>
                <Text
                  style={{ color: theme.pageTextLight, whiteSpace: 'nowrap' }}
                >
                  | {invoice.closing_date < today ? t('Fechada') : t('Aberta')}{' '}
                  |
                </Text>
                <Text
                  style={{
                    color: status.color,
                    fontWeight: 700,
                    whiteSpace: 'nowrap',
                  }}
                >
                  {status.label}
                </Text>
                <Text
                  style={{
                    marginLeft: 'auto',
                    fontWeight: 700,
                    whiteSpace: 'nowrap',
                  }}
                >
                  {formatAccountAmount(invoice.total_amount, format)}
                </Text>
              </>
            ) : (
              <Text style={{ marginLeft: 'auto', color: theme.pageTextLight }}>
                <Trans>Sem fatura neste mês</Trans>
              </Text>
            )}
          </View>
        );
      })}
    </View>
  );
}

function CreditCardRow({
  card,
  invoices,
  paymentAccount,
  onEdit,
  onOpen,
  onRefund,
  onPayInvoice,
  onAdjustInvoice,
  selectedMonth,
  usedLimit,
}: {
  usedLimit: number;
  card: CreditCardEntity;
  invoices: CreditCardInvoice[];
  paymentAccount?: AccountEntity;
  onEdit: () => void;
  onOpen: () => void;
  onRefund: () => void;
  onPayInvoice: (amount: number) => void;
  onAdjustInvoice: (invoice: CreditCardInvoice, amount: number) => void;
  selectedMonth: string;
}) {
  const [isAdjusting, setIsAdjusting] = useState(false);
  const swipeRef = useRef<SwipeHandle>(null);
  const { t } = useTranslation();
  const format = useFormat();
  const monthInvoice =
    invoices.find(invoice => invoice.due_date.startsWith(selectedMonth)) ??
    null;
  const oldestUnpaidInvoice = invoices.find(
    invoice => invoice.remaining_amount > 0,
  );
  // The one receiving purchases made today; later ones can exist already.
  const currentInvoice =
    invoices.find(invoice => invoice.closing_date >= monthUtils.currentDay()) ??
    invoices[invoices.length - 1];
  const invoice = monthInvoice ?? oldestUnpaidInvoice ?? currentInvoice;
  const invoiceAmount = invoice?.remaining_amount ?? 0;

  const usedPercent =
    card.limit_amount > 0
      ? Math.min(100, Math.round((usedLimit / card.limit_amount) * 100))
      : 0;
  const remainingLimit = Math.max(card.limit_amount - usedLimit, 0);

  // A press that ends a swipe, or only closes the card, does nothing else.
  const unlessSwiped = (action: () => void) => () => {
    if (!swipeRef.current?.consumeSwipe()) {
      action();
    }
  };

  return (
    <>
      <SwipeToEdit
        ref={swipeRef}
        label={t('Edit')}
        editLabel={t('Editar cartão')}
        releaseLabel={t('Solte para editar')}
        onEdit={onEdit}
      >
        <View
          data-testid="credit-card-row"
          style={{
            padding: `${spacing.sm}px ${spacing.md}px`,
            gap: spacing.xs,
            borderRadius: radius.sheet,
            backgroundColor: theme.settingsCardBackground,
            border: `1px solid ${theme.settingsCardBorder}`,
          }}
        >
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: spacing.sm,
            }}
          >
            {/* Cards are dragged by holding them; this handle is only for the
              keyboard and screen readers. */}
            <Button
              slot="drag"
              variant="bare"
              aria-label={t('Drag {{name}}', { name: card.name })}
              style={{
                position: 'absolute',
                width: 1,
                height: 1,
                minWidth: 1,
                padding: 0,
                overflow: 'hidden',
                clipPath: 'inset(50%)',
              }}
            />
            <Button
              variant="bare"
              aria-label={t('View credit card {{name}} transactions', {
                name: card.name,
              })}
              isDisabled={!card.card_account_id}
              onPress={unlessSwiped(onOpen)}
              style={{
                flex: 1,
                minWidth: 0,
                justifyContent: 'flex-start',
                gap: spacing.sm,
                padding: 0,
              }}
            >
              <View
                style={{
                  width: 32,
                  height: 32,
                  flexShrink: 0,
                  alignItems: 'center',
                  justifyContent: 'center',
                  borderRadius: radius.pill,
                  backgroundColor: card.color || LEGACY_CHART_COLORS[0],
                  color: theme.mobileHeaderText,
                }}
              >
                <CardBrandLogo brand={card.brand ?? null} />
              </View>
              <View style={{ flex: 1, minWidth: 0, textAlign: 'left' }}>
                <Text style={{ fontWeight: 600 }}>{card.name}</Text>
                {card.institution && (
                  <Text style={{ color: theme.pageTextLight, fontSize: 11 }}>
                    {card.institution}
                  </Text>
                )}
              </View>
            </Button>
            <Button
              variant="bare"
              aria-label={t('Edit credit card {{name}}', { name: card.name })}
              onPress={onEdit}
              style={{
                position: 'absolute',
                width: 1,
                height: 1,
                minWidth: 1,
                padding: 0,
                overflow: 'hidden',
                clipPath: 'inset(50%)',
              }}
            />
            <View style={{ alignItems: 'flex-end' }}>
              <Text style={{ fontWeight: 700, color: theme.mobileDebtText }}>
                {formatAccountAmount(invoiceAmount, format)}
              </Text>
              {!!monthInvoice?.remaining_amount && (
                <Text style={{ color: theme.pageTextLight, fontSize: 11 }}>
                  <Trans>A pagar</Trans>
                </Text>
              )}
            </View>
          </View>

          {invoice && (
            <Text style={{ color: theme.pageTextLight, fontSize: 11 }}>
              <Trans>Fechamento</Trans>{' '}
              {formatInvoiceDateBR(invoice.closing_date)} ·{' '}
              <Trans>Vencimento</Trans> {formatInvoiceDateBR(invoice.due_date)}
            </Text>
          )}
          <View
            style={{
              width: '100%',
              height: 6,
              flexShrink: 0,
              borderRadius: radius.pill,
              overflow: 'hidden',
              backgroundColor: theme.tableBorder,
            }}
          >
            <View
              style={{
                width: `${usedPercent}%`,
                height: '100%',
                backgroundColor: theme.mobileHighlightBackground,
              }}
            />
          </View>
          <View
            style={{ flexDirection: 'row', justifyContent: 'space-between' }}
          >
            <Text style={{ color: theme.mobileContentText, fontSize: 11 }}>
              <Trans>Usado</Trans> {formatAccountAmount(usedLimit, format)} de{' '}
              {formatAccountAmount(card.limit_amount, format)}
            </Text>
            <Text style={{ color: theme.pageTextLight, fontSize: 11 }}>
              <Trans>Restam</Trans>{' '}
              {formatAccountAmount(remainingLimit, format)}
            </Text>
          </View>

          {!!invoice?.projected_amount && (
            <Text
              data-testid="invoice-projected"
              style={{ color: theme.pageTextLight, fontSize: 11 }}
            >
              <Trans>Não efetivada:</Trans>{' '}
              {formatAccountAmount(invoice.projected_amount, format)}
            </Text>
          )}

          {!!invoice?.carried_in && (
            <Text style={{ color: theme.warningText, fontSize: 11 }}>
              <Trans>Inclui da fatura anterior:</Trans>{' '}
              {formatAccountAmount(invoice.carried_in, format)}
            </Text>
          )}

          <View
            style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}
          >
            <Button
              variant="normal"
              style={{ flex: '1 1 auto', minHeight: 36 }}
              onPress={unlessSwiped(onRefund)}
            >
              <Trans>Estorno</Trans>
            </Button>
            <Button
              variant="normal"
              style={{ flex: '1 1 auto', minHeight: 36, whiteSpace: 'nowrap' }}
              // Purchases only count up to today, so a later invoice has nothing
              // to compare with yet.
              isDisabled={
                !invoice || invoice.period_start > monthUtils.currentDay()
              }
              onPress={unlessSwiped(() => setIsAdjusting(true))}
            >
              <Trans>Ajuste manual</Trans>
            </Button>
            <Button
              variant="primary"
              style={{ flex: '1 1 auto', minHeight: 36 }}
              isDisabled={!paymentAccount || invoiceAmount <= 0}
              onPress={unlessSwiped(() => onPayInvoice(invoiceAmount))}
            >
              <Trans>Pay invoice</Trans>
            </Button>
          </View>
        </View>
      </SwipeToEdit>
      {isAdjusting && invoice && (
        <AdjustAmountDialog
          title={t('Ajuste manual')}
          currentLabel={t('Fatura atual:')}
          inputLabel={t('Valor correto da fatura')}
          current={invoiceAmount}
          onClose={() => setIsAdjusting(false)}
          onConfirm={amount => {
            setIsAdjusting(false);
            onAdjustInvoice(invoice, amount);
          }}
        />
      )}
    </>
  );
}

function CreditCardEditor({
  card,
  accounts,
  isSaving,
  onClose,
  onDelete,
  onSave,
  errorMessage,
}: {
  card: CreditCardEntity | null;
  accounts: AccountEntity[];
  isSaving: boolean;
  onClose: () => void;
  onDelete?: () => void;
  onSave: (values: {
    name: string;
    institution: string;
    accountId: string;
    limitAmount: number;
    closingDay: number;
    dueDay: number;
    brand: string;
    color: string;
  }) => void;
  errorMessage: string;
}) {
  const { t } = useTranslation();
  const [name, setName] = useState(card?.name ?? '');
  const [institution, setInstitution] = useState(card?.institution ?? '');
  const [brand, setBrand] = useState(card?.brand ?? 'Visa');
  const [accountId, setAccountId] = useState(card?.account_id ?? '');
  const format = useFormat();
  const [limit, setLimit] = useState(
    card ? integerToCurrencyWithDecimal(card.limit_amount) : '',
  );
  const [closingDay, setClosingDay] = useState(String(card?.closing_day ?? 1));
  const [dueDay, setDueDay] = useState(String(card?.due_day ?? 1));
  const [color, setColor] = useState(card?.color || LEGACY_CHART_COLORS[0]);
  const title = card ? t('Edit credit card') : t('Add credit card');

  const limitAmount = format.fromEdit(limit) ?? 0;
  const limitInput = useMoneyInput(limit, setLimit);
  const parsedClosingDay = Number.parseInt(closingDay, 10);
  const parsedDueDay = Number.parseInt(dueDay, 10);
  const canSave =
    name.trim().length > 0 &&
    accountId.length > 0 &&
    limitAmount >= 0 &&
    Number.isInteger(parsedClosingDay) &&
    parsedClosingDay >= 1 &&
    parsedClosingDay <= 31 &&
    Number.isInteger(parsedDueDay) &&
    parsedDueDay >= 1 &&
    parsedDueDay <= 31;

  return (
    <ModalOverlay
      isOpen
      isDismissable={!isSaving}
      onOpenChange={isOpen => {
        if (!isOpen) onClose();
      }}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: MODAL_Z_INDEX,
        display: 'flex',
        alignItems: 'flex-end',
        backgroundColor: theme.overlayBackground,
      }}
    >
      <AriaModal
        style={{
          width: '100%',
          maxHeight: '90dvh',
          overflowY: 'auto',
          borderRadius: `${radius.sheet}px ${radius.sheet}px 0 0`,
          backgroundColor: theme.modalBackground,
          paddingBottom: 'env(safe-area-inset-bottom)',
        }}
      >
        <Dialog
          aria-label={title}
          style={{
            outline: 'none',
            padding: `${spacing.lg}px ${spacing.lg}px ${spacing.xl}px`,
          }}
        >
          <View
            style={{
              width: 36,
              height: 4,
              margin: `0 auto ${spacing.lg}px`,
              borderRadius: radius.pill,
              backgroundColor: theme.modalBorder,
            }}
          />
          <View
            style={{
              width: '100%',
              minHeight: 120,
              marginBottom: spacing.lg,
              padding: spacing.lg,
              justifyContent: 'space-between',
              borderRadius: radius.sheet,
              backgroundColor: color,
              boxShadow: styles.shadowLarge.boxShadow,
              color: theme.accentContrast,
            }}
          >
            <Text style={{ color: theme.accentContrast, fontWeight: 700 }}>
              {name || t('Credit card')}
            </Text>
            <View
              style={{
                flexDirection: 'row',
                justifyContent: 'space-between',
                alignItems: 'flex-end',
              }}
            >
              <Text style={{ color: theme.accentContrast, fontSize: 12 }}>
                {institution || t('Institution')}
              </Text>
              <Text style={{ color: theme.accentContrast, fontWeight: 700 }}>
                {brand}
              </Text>
            </View>
          </View>
          <Text
            style={{
              ...styles.largeText,
              color: theme.pageText,
              display: 'block',
              marginBottom: spacing.lg,
            }}
          >
            {title}
          </Text>
          <EditorField label={t('Card name')}>
            <Input
              aria-label={t('Card name')}
              value={name}
              onChange={event => setName(event.currentTarget.value)}
              autoFocus
              style={mobileFieldStyle}
            />
          </EditorField>
          <EditorField label={t('Institution')}>
            <Input
              aria-label={t('Institution')}
              value={institution}
              onChange={event => setInstitution(event.currentTarget.value)}
              style={mobileFieldStyle}
            />
          </EditorField>
          <EditorField label={t('Card brand')}>
            <MobileSelect
              label={t('Card brand')}
              value={brand}
              onChange={setBrand}
              groups={[
                {
                  options: CREDIT_CARD_BRANDS.map(item => ({
                    value: item,
                    label: item,
                  })),
                },
              ]}
            />
          </EditorField>
          <EditorField label={t('Payment account')}>
            <MobileSelect
              label={t('Payment account')}
              placeholder={t('Select an account')}
              value={accountId}
              onChange={setAccountId}
              groups={getAccountGroups(accounts, [], {
                accounts: t('Accounts'),
                cards: t('Credit cards'),
              })}
            />
          </EditorField>
          <EditorField label={t('Credit limit')}>
            <Input
              aria-label={t('Credit limit')}

              {...limitInput}
              style={mobileFieldStyle}
            />
          </EditorField>
          <View style={{ flexDirection: 'row', gap: spacing.sm }}>
            <EditorField label={t('Closing day')}>
              <Input
                aria-label={t('Closing day')}
                type="number"
                min="1"
                max="31"
                value={closingDay}
                onChange={event => setClosingDay(event.currentTarget.value)}
                style={mobileFieldStyle}
              />
            </EditorField>
            <EditorField label={t('Due day')}>
              <Input
                aria-label={t('Due day')}
                type="number"
                min="1"
                max="31"
                value={dueDay}
                onChange={event => setDueDay(event.currentTarget.value)}
                style={mobileFieldStyle}
              />
            </EditorField>
          </View>
          <EditorField label={t('Card color')}>
            <ColorPicker
              recentLabel={t('Recentes')}
              saveLabel={t('Save')}
              cancelLabel={t('Cancel')}
              colorLabel={t('Card color')}
              value={color}
              onChange={nextColor => setColor(nextColor.toString('hex'))}
            >
              <Button variant="bare" style={{ gap: spacing.sm }}>
                <View
                  style={{
                    width: 32,
                    height: 32,
                    borderRadius: radius.pill,
                    backgroundColor: color,
                  }}
                />
                <Trans>Choose color</Trans>
              </Button>
            </ColorPicker>
          </EditorField>

          {errorMessage && (
            <Text role="alert" style={{ color: theme.errorText }}>
              {errorMessage}
            </Text>
          )}

          <View
            style={{
              flexDirection: 'row',
              gap: spacing.sm,
              marginTop: spacing.xl,
            }}
          >
            {onDelete && (
              <Button
                variant="bare"
                style={{ color: theme.errorText }}
                onPress={onDelete}
              >
                <Trans>Delete</Trans>
              </Button>
            )}
            <Button
              variant="normal"
              style={{ flex: 1, height: styles.mobileMinHeight }}
              onPress={onClose}
              isDisabled={isSaving}
            >
              <Trans>Cancel</Trans>
            </Button>
            <Button
              variant="primary"
              style={{ flex: 1, height: styles.mobileMinHeight }}
              isDisabled={!canSave || isSaving}
              onPress={() =>
                onSave({
                  name: name.trim(),
                  institution: institution.trim(),
                  accountId,
                  limitAmount,
                  closingDay: parsedClosingDay,
                  dueDay: parsedDueDay,
                  brand,
                  color,
                })
              }
            >
              <Trans>Done</Trans>
            </Button>
          </View>
        </Dialog>
      </AriaModal>
    </ModalOverlay>
  );
}

function CardBrandLogo({ brand }: { brand: string | null }) {
  const normalized = (brand || 'Visa').toLowerCase();
  const label = normalized.includes('master')
    ? 'MC'
    : normalized.includes('american')
      ? 'AMEX'
      : normalized.includes('hiper')
        ? 'H'
        : normalized.includes('elo')
          ? 'Elo'
          : normalized.includes('aura')
            ? 'Aura'
            : 'VISA';

  return (
    <Text
      style={{
        color: theme.mobileContentText,
        fontSize: normalized.includes('american') ? 8 : 10,
        fontWeight: 900,
        letterSpacing: 0.2,
      }}
    >
      {label}
    </Text>
  );
}

function EditorField({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <View style={{ flex: 1, marginBottom: spacing.md }}>
      <FieldLabel title={label} flush style={{ padding: 0 }} />
      {children}
    </View>
  );
}
