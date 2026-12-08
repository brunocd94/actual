import { useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import {
  Modal as AriaModal,
  Dialog,
  ModalOverlay,
} from 'react-aria-components';
import { Trans, useTranslation } from 'react-i18next';

import { Button } from '@actual-app/components/button';
import {
  ColorPicker,
  DEFAULT_COLOR_SET,
} from '@actual-app/components/color-picker';
import {
  SvgAdd,
  SvgCheveronLeft,
  SvgCreditCard,
  SvgDotsHorizontalTriple,
} from '@actual-app/components/icons/v1';
import { Input } from '@actual-app/components/input';
import { styles } from '@actual-app/components/styles';
import { Text } from '@actual-app/components/text';
import { theme } from '@actual-app/components/theme';
import { radius, spacing } from '@actual-app/components/tokens';
import { View } from '@actual-app/components/view';
import { integerToAmount } from '@actual-app/core/shared/util';
import type {
  AccountEntity,
  CreditCardEntity,
  CreditCardInvoice,
} from '@actual-app/core/types/models';

import { MODAL_Z_INDEX } from '#components/common/Modal';
import {
  useCreditCardInvoices,
  useCreditCards,
  useDeleteCreditCardMutation,
  useSaveCreditCardMutation,
} from '#credit-cards';
import { useAccounts } from '#hooks/useAccounts';
import { useFormat } from '#hooks/useFormat';
import { useNavigate } from '#hooks/useNavigate';
import { pushModal } from '#modals/modalsSlice';
import { useDispatch } from '#redux';

type CreditCardEditorState = CreditCardEntity | null | 'new';

export function MobileCreditCardsPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const { data: cards = [] } = useCreditCards();
  const { data: invoices = [] } = useCreditCardInvoices();
  const { data: accounts = [] } = useAccounts();
  const [editor, setEditor] = useState<CreditCardEditorState>(null);
  const [errorMessage, setErrorMessage] = useState('');
  const { mutateAsync: saveCreditCard, isPending: isSaving } =
    useSaveCreditCardMutation();
  const { mutateAsync: deleteCreditCard } = useDeleteCreditCardMutation();

  const activeCards = cards.filter(card => !card.tombstone);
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
    color: string;
  }) {
    try {
      await saveCreditCard({
        ...(editor && editor !== 'new' && { id: editor.id }),
        ...values,
      });
      setEditor(null);
      setErrorMessage('');
    } catch (error) {
      console.error('Unable to save credit card:', error);
      setErrorMessage(t('Could not save this credit card. Please try again.'));
    }
  }

  function onDelete(card: CreditCardEntity) {
    dispatch(
      pushModal({
        modal: {
          name: 'confirm-delete',
          options: {
            message: t('Are you sure you want to delete this credit card?'),
            onConfirm: () => {
              void deleteCreditCard({ id: card.id }).then(
                () => setEditor(null),
                error => {
                  console.error('Unable to delete credit card:', error);
                  setErrorMessage(
                    t('Could not delete this credit card. Please try again.'),
                  );
                },
              );
            },
          },
        },
      }),
    );
  }

  return (
    <View style={{ flex: 1 }}>
      <View
        style={{
          height: `calc(50px + env(safe-area-inset-top))`,
          paddingTop: 'env(safe-area-inset-top)',
          flexDirection: 'row',
          alignItems: 'center',
          backgroundColor: theme.mobileHeaderBackground,
          '& *': { color: theme.mobileHeaderText },
        }}
      >
        <View style={{ flexBasis: '25%', flexDirection: 'row' }}>
          <Button
            variant="bare"
            aria-label={t('Back')}
            style={{ margin: 10 }}
            onPress={() => navigate(-1)}
          >
            <SvgCheveronLeft width={24} height={24} />
          </Button>
        </View>
        <h1
          style={{
            flexBasis: '50%',
            margin: 0,
            textAlign: 'center',
            fontSize: 17,
            fontWeight: 500,
          }}
        >
          <Trans>Credit cards</Trans>
        </h1>
        <View
          style={{
            flexBasis: '25%',
            justifyContent: 'flex-end',
            flexDirection: 'row',
          }}
        >
          <Button
            variant="bare"
            aria-label={t('Add credit card')}
            style={{ margin: 10 }}
            onPress={() => {
              setErrorMessage('');
              setEditor('new');
            }}
          >
            <SvgAdd width={20} height={20} />
          </Button>
        </View>
      </View>

      <View
        style={{
          flex: 1,
          minHeight: 0,
          overflowY: 'auto',
          padding: `${spacing.md}px ${spacing.md}px 100px`,
        }}
      >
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
          <View style={{ gap: spacing.md }}>
            {activeCards.map(card => {
              const paymentAccount = accounts.find(
                account => account.id === card.account_id,
              );
              return (
                <CreditCardRow
                  key={card.id}
                  card={card}
                  invoices={invoices.filter(
                    invoice => invoice.card_id === card.id,
                  )}
                  paymentAccount={paymentAccount}
                  onEdit={() => {
                    setErrorMessage('');
                    setEditor(card);
                  }}
                  onNewExpense={() =>
                    navigate(
                      `/transactions/new?type=card&card=${encodeURIComponent(card.id)}`,
                    )
                  }
                  onPayInvoice={amount => {
                    if (!paymentAccount || !card.card_account_id) {
                      setErrorMessage(
                        t('Select a payment account for this credit card.'),
                      );
                      return;
                    }
                    const params = new URLSearchParams({
                      type: 'transfer',
                      account: paymentAccount.name,
                      card: card.id,
                      amount: String(integerToAmount(amount)),
                    });
                    navigate(`/transactions/new?${params.toString()}`);
                  }}
                />
              );
            })}
          </View>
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
    </View>
  );
}

function CreditCardRow({
  card,
  invoices,
  paymentAccount,
  onEdit,
  onNewExpense,
  onPayInvoice,
}: {
  card: CreditCardEntity;
  invoices: CreditCardInvoice[];
  paymentAccount?: AccountEntity;
  onEdit: () => void;
  onNewExpense: () => void;
  onPayInvoice: (amount: number) => void;
}) {
  const { t } = useTranslation();
  const format = useFormat();
  const oldestUnpaidInvoice = invoices.find(
    invoice => invoice.remaining_amount > 0,
  );
  const currentInvoice = invoices[invoices.length - 1];
  const invoice = oldestUnpaidInvoice ?? currentInvoice;
  const invoiceAmount = invoice?.remaining_amount ?? 0;

  return (
    <View
      style={{
        padding: spacing.md,
        gap: spacing.sm,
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
        <View
          style={{
            width: 42,
            height: 42,
            alignItems: 'center',
            justifyContent: 'center',
            borderRadius: radius.pill,
            backgroundColor: card.color || DEFAULT_COLOR_SET[0],
            color: theme.mobileHeaderText,
          }}
        >
          <SvgCreditCard width={21} height={21} />
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={{ ...styles.mediumText, fontWeight: 600 }}>
            {card.name}
          </Text>
          <Text style={{ color: theme.pageTextLight }}>
            {card.institution || paymentAccount?.name}
          </Text>
        </View>
        <Button
          variant="bare"
          aria-label={t('Edit credit card {{name}}', { name: card.name })}
          onPress={onEdit}
        >
          <SvgDotsHorizontalTriple width={18} height={18} />
        </Button>
      </View>

      <View style={{ gap: 4 }}>
        <Text style={{ color: theme.pageTextLight }}>
          {oldestUnpaidInvoice ? (
            <Trans>Oldest unpaid invoice</Trans>
          ) : (
            <Trans>Current invoice</Trans>
          )}
        </Text>
        <Text style={{ ...styles.largeText, fontWeight: 600 }}>
          {format(integerToAmount(invoiceAmount), 'financial')}
        </Text>
        {invoice && (
          <Text style={{ color: theme.pageTextLight }}>
            <Trans>Due {{ date: formatInvoiceDate(invoice.due_date) }}</Trans>
          </Text>
        )}
        <Text style={{ color: theme.pageTextLight }}>
          <Trans>
            Limit: {{ amount: format(card.limit_amount, 'financial') }}
          </Trans>
          {' · '}
          <Trans>Closes on day {{ day: card.closing_day }}</Trans>
          {' · '}
          <Trans>Due on day {{ day: card.due_day }}</Trans>
        </Text>
        {paymentAccount && (
          <Text style={{ color: theme.pageTextLight }}>
            <Trans>Paid from {{ account: paymentAccount.name }}</Trans>
          </Text>
        )}
      </View>

      <View style={{ flexDirection: 'row', gap: spacing.sm }}>
        <Button
          variant="normal"
          style={{ flex: 1, minHeight: styles.mobileMinHeight }}
          onPress={onNewExpense}
        >
          <Trans>New expense</Trans>
        </Button>
        <Button
          variant="primary"
          style={{ flex: 1, minHeight: styles.mobileMinHeight }}
          isDisabled={!paymentAccount || invoiceAmount <= 0}
          onPress={() => onPayInvoice(invoiceAmount)}
        >
          <Trans>Pay invoice</Trans>
        </Button>
      </View>
    </View>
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
    color: string;
  }) => void;
  errorMessage: string;
}) {
  const { t } = useTranslation();
  const [name, setName] = useState(card?.name ?? '');
  const [institution, setInstitution] = useState(card?.institution ?? '');
  const [accountId, setAccountId] = useState(card?.account_id ?? '');
  const [limit, setLimit] = useState(
    card ? String(integerToAmount(card.limit_amount)) : '0',
  );
  const [closingDay, setClosingDay] = useState(String(card?.closing_day ?? 1));
  const [dueDay, setDueDay] = useState(String(card?.due_day ?? 1));
  const [color, setColor] = useState(card?.color || DEFAULT_COLOR_SET[0]);
  const title = card ? t('Edit credit card') : t('Add credit card');

  const parsedLimit = Number.parseFloat(limit.replace(',', '.')) || 0;
  const parsedClosingDay = Number.parseInt(closingDay, 10);
  const parsedDueDay = Number.parseInt(dueDay, 10);
  const canSave =
    name.trim().length > 0 &&
    accountId.length > 0 &&
    parsedLimit >= 0 &&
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
          <Text
            style={{
              ...styles.largeText,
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
            />
          </EditorField>
          <EditorField label={t('Institution')}>
            <Input
              aria-label={t('Institution')}
              value={institution}
              onChange={event => setInstitution(event.currentTarget.value)}
            />
          </EditorField>
          <EditorField label={t('Payment account')}>
            <select
              aria-label={t('Payment account')}
              value={accountId}
              onChange={event => setAccountId(event.currentTarget.value)}
              style={{
                width: '100%',
                minHeight: styles.mobileMinHeight,
                padding: spacing.sm,
                border: `1px solid ${theme.formInputBorder}`,
                borderRadius: radius.sm,
                backgroundColor: theme.formInputBackground,
                color: theme.formInputText,
              }}
            >
              <option value="">
                <Trans>Select an account</Trans>
              </option>
              {accounts.map(account => (
                <option key={account.id} value={account.id}>
                  {account.name}
                </option>
              ))}
            </select>
          </EditorField>
          <EditorField label={t('Credit limit')}>
            <Input
              aria-label={t('Credit limit')}
              type="number"
              min="0"
              step="0.01"
              value={limit}
              onChange={event => setLimit(event.currentTarget.value)}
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
              />
            </EditorField>
          </View>
          <EditorField label={t('Card color')}>
            <ColorPicker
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
                  limitAmount: Math.round(parsedLimit * 100),
                  closingDay: parsedClosingDay,
                  dueDay: parsedDueDay,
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

function formatInvoiceDate(date: string) {
  return new Date(`${date}T12:00:00`).toLocaleDateString();
}

function EditorField({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <View style={{ gap: spacing.xs, marginBottom: spacing.md }}>
      <Text style={{ color: theme.pageTextLight }}>{label}</Text>
      {children}
    </View>
  );
}
