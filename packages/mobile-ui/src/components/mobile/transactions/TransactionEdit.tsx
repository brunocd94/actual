import {
  forwardRef,
  memo,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Trans, useTranslation } from 'react-i18next';
import { useLocation, useParams, useSearchParams } from 'react-router';

import { Button } from '@myfinances/components/button';
import { SvgSplit } from '@myfinances/components/icons/v0';
import {
  SvgAdd,
  SvgCalendar,
  SvgCheveronDown,
  SvgCreditCard,
  SvgPiggyBank,
  SvgTrash,
} from '@myfinances/components/icons/v1';
import { SvgPencilWriteAlternate } from '@myfinances/components/icons/v2';
import { styles } from '@myfinances/components/styles';
import { Text } from '@myfinances/components/text';
import { theme } from '@myfinances/components/theme';
import { View } from '@myfinances/components/view';
import { send } from '@myfinances/core/platform/client/connection';
import { DEFAULT_MAX_DISTANCE_METERS } from '@myfinances/core/shared/constants';
import {
  hasPartialPaymentTag,
  setPartialPaymentTag,
} from '@myfinances/core/shared/credit-cards';
import { calculateDistance } from '@myfinances/core/shared/location-utils';
import * as monthUtils from '@myfinances/core/shared/months';
import { q } from '@myfinances/core/shared/query';
import { DEFAULT_UPCOMING_SCHEDULE_DAYS } from '@myfinances/core/shared/schedules';
import {
  addSplitTransaction,
  deleteTransaction,
  makeEmptySplitSubtransactions,
  realizeTempTransactions,
  splitTransaction,
  ungroupTransactions,
  updateTransaction,
} from '@myfinances/core/shared/transactions';
import {
  amountToInteger,
  applyFindReplace,
  diffItems,
  getChangedValues,
  groupById,
  integerToAmount,
  titleFirst,
} from '@myfinances/core/shared/util';
import type {
  AccountEntity,
  CategoryEntity,
  CreditCardEntity,
  PayeeEntity,
  TransactionEntity,
} from '@myfinances/core/types/models';
import {
  format as formatDate,
  isValid as isValidDate,
  parse as parseDate,
  parseISO,
} from 'date-fns';
import { v4 as uuidv4 } from 'uuid';

import { NoteInsertHashButton } from '#components/autocomplete/NoteInsertHashButton';
import { NoteTagAutocomplete } from '#components/autocomplete/NoteTagAutocomplete';
import { Checkbox } from '#components/forms';
import { suggestCategoryFromHistory } from '#components/mobile/insights/helpers';
import { MobileBackButton } from '#components/mobile/MobileBackButton';
import {
  FieldLabel,
  InputField,
  mobileFieldStyle,
  TapField,
  ToggleField,
} from '#components/mobile/MobileForms';
import { getAccountGroups } from '#components/mobile/picker/accountGroups';
import { DateField } from '#components/mobile/picker/DateField';
import { MobileSelect } from '#components/mobile/picker/MobileSelect';
import { TagPicker } from '#components/mobile/tags/TagPicker';
import { getPrettyPayee } from '#components/mobile/utils';
import { MobilePageHeader, Page } from '#components/Page';
import {
  propagateRuleChangeToSubtransactions,
  transactionForRulesFromList,
} from '#components/transactions/applyRulesToTransaction';
import {
  getClearedFieldNames,
  shouldApplyRuleChange,
  trackClearedField,
} from '#components/transactions/table/utils';
import { useCreditCards } from '#credit-cards';
import { useAccounts } from '#hooks/useAccounts';
import { useCategories } from '#hooks/useCategories';
import { useDateFormat } from '#hooks/useDateFormat';
import { useFormat } from '#hooks/useFormat';
import { useLocale } from '#hooks/useLocale';
import { useLocalPref } from '#hooks/useLocalPref';
import { useLocationPermission } from '#hooks/useLocationPermission';
import { useNavigate } from '#hooks/useNavigate';
import { useNearbyPayees } from '#hooks/useNearbyPayees';
import { usePayees } from '#hooks/usePayees';
import { useQuickStatus } from '#hooks/useQuickStatus';
import {
  SingleActiveEditFormProvider,
  useSingleActiveEditForm,
} from '#hooks/useSingleActiveEditForm';
import { useSyncedPref } from '#hooks/useSyncedPref';
import { pushModal } from '#modals/modalsSlice';
import { parseNotes } from '#notes/linkParser';
import { addNotification } from '#notifications/notificationsSlice';
import { useSavePayeeLocationMutation } from '#payees';
import { locationService } from '#payees/location';
import { aqlQuery } from '#queries/aqlQuery';
import { useDispatch, useSelector } from '#redux';
import { setLastTransaction } from '#transactions/transactionsSlice';
import { getErrorNotification } from '#util/errorNotification';
import { formatAccountAmount } from '#util/formatAccountAmount';
import { getStatusLabel } from '#util/schedule';
import {
  calculateFutureTransactionInfo,
  createSingleTimeScheduleFromTransaction,
  isFutureTransaction,
} from '#util/schedule-actions';

import { AmountInput } from './AmountInput';
import { applyInstallmentEdit } from './installmentEdit';
import {
  addInstallmentMarker,
  formatInvoiceDateBR,
  getInstallmentScheduleDates,
  parseInstallmentInfo,
  splitInstallmentAmounts,
  stripInstallmentMetadata,
} from './installments';
import {
  getDefaultInvoiceMonth,
  getInvoiceDates,
  getInvoiceMonth,
  getInvoiceMonthOptions,
  getInvoiceTiming,
  toStoredInvoiceMonth,
} from './invoiceMonth';
import { SplitAmountInput } from './SplitAmountInput';

function getFieldName(transactionId: TransactionEntity['id'], field: string) {
  return `${field}-${transactionId}`;
}

function formatTags(value: string) {
  return value
    .split(/\s+/)
    .filter(Boolean)
    .map(tag => (tag.startsWith('#') ? tag : `#${tag}`))
    .join(' ');
}

function serializeTransaction(
  transaction: TransactionEntity,
  dateFormat: string,
) {
  const { date, amount } = transaction;
  const error =
    transaction.error?.type === 'SplitTransactionError'
      ? {
          ...transaction.error,
          difference: Number.isInteger(transaction.error.difference)
            ? transaction.error.difference
            : amountToInteger(transaction.error.difference),
        }
      : transaction.error;
  return {
    ...transaction,
    date: formatDate(parseISO(date), dateFormat),
    amount: integerToAmount(amount || 0),
    error,
  };
}

function deserializeTransaction(
  transaction: TransactionEntity,
  originalTransaction: TransactionEntity | null,
  dateFormat: string,
) {
  const { amount, date: originalDate, ...realTransaction } = transaction;

  const dayMonth = monthUtils.getDayMonthRegex(dateFormat);
  let date: string | null = originalDate;
  if (dayMonth.test(date)) {
    const test = parseDate(
      date,
      monthUtils.getDayMonthFormat(dateFormat),
      new Date(),
    );
    if (isValidDate(test)) {
      date = monthUtils.dayFromDate(test);
    } else {
      date = null;
    }
  } else {
    const test = parseDate(date, dateFormat, new Date());
    // This is a quick sanity check to make sure something invalid
    // like "year 201" was entered
    if (test.getFullYear() > 2000 && isValidDate(test)) {
      date = monthUtils.dayFromDate(test);
    } else {
      date = null;
    }
  }

  if (date == null) {
    date =
      (originalTransaction && originalTransaction.date) ||
      monthUtils.currentDay();
  }

  const error =
    realTransaction.error?.type === 'SplitTransactionError'
      ? {
          ...realTransaction.error,
          difference: Number.isInteger(realTransaction.error.difference)
            ? realTransaction.error.difference
            : amountToInteger(realTransaction.error.difference),
        }
      : realTransaction.error;
  return {
    ...realTransaction,
    date,
    amount: amountToInteger(amount || 0),
    error,
  };
}

export function lookupName(items: CategoryEntity[], id?: CategoryEntity['id']) {
  if (!id) {
    return null;
  }
  return items.find(item => item.id === id)?.name;
}

// What the person typed, without tags or installment markers.
function getDescriptionText(notes: TransactionEntity['notes']) {
  return parseNotes(stripInstallmentMetadata(notes ?? ''))
    .filter(segment => segment.type !== 'tag')
    .map(segment =>
      segment.type === 'link'
        ? segment.displayText || segment.content
        : segment.content,
    )
    .join('')
    .trim();
}

// A blank description takes the subcategory name, or the fallback. A split without its own
// subcategory takes the description of the transaction it belongs to.
function fillBlankDescriptions(
  transactions: TransactionEntity[],
  categories: CategoryEntity[],
  fallback: string,
) {
  const [parent] = transactions;
  return transactions.map(transaction => {
    if (getDescriptionText(transaction.notes)) {
      return transaction;
    }
    const description =
      lookupName(categories, transaction.category) ??
      (transaction.is_child ? getDescriptionText(parent.notes) : fallback);
    return description
      ? {
          ...transaction,
          notes: [description, transaction.notes].filter(Boolean).join(' '),
        }
      : transaction;
  });
}

const dropdownChevron = (
  <SvgCheveronDown
    width={14}
    height={14}
    style={{ color: theme.pageTextSubdued, marginRight: 8 }}
  />
);

export function Status({
  status,
  isSplit = false,
}: {
  status?: string;
  isSplit?: boolean;
}) {
  const { t } = useTranslation();

  let color: string | undefined;

  switch (status) {
    case 'missed':
      color = theme.errorText;
      break;
    case 'due':
      color = theme.warningText;
      break;
    case 'upcoming':
      color = theme.tableHeaderText;
      break;
    default:
      return null;
  }

  return (
    <Text
      style={{
        fontSize: 11,
        color,
        fontStyle: 'italic',
        textAlign: 'left',
      }}
    >
      {isSplit
        ? t('{{status}} (Split)', {
            status: titleFirst(getStatusLabel(status)),
          })
        : titleFirst(getStatusLabel(status))}
    </Text>
  );
}

type FooterProps = {
  transactions: TransactionEntity[];
  isAdding: boolean;
  onAdd: () => void;
  onSave: () => void;
  onSchedule: () => void;
  onSplit: (id: TransactionEntity['id']) => void;
  onAddSplit: (id: TransactionEntity['id']) => void;
  onEmptySplitFound: (id: TransactionEntity['id']) => void;
  editingField?: string;
  isFuture: boolean;
  isCardPurchase: boolean;
  isIncome: boolean;
  isTransfer: boolean;
  onEditField: (
    id: TransactionEntity['id'],
    field: 'category' | 'payee' | 'account' | 'date' | 'amount' | 'notes',
  ) => void;
};

function Footer({
  transactions,
  isAdding,
  onAdd,
  onSave,
  onSchedule,
  onSplit,
  onAddSplit,
  onEmptySplitFound,
  editingField,
  onEditField,
  isFuture,
  isCardPurchase,
  isIncome,
  isTransfer,
}: FooterProps) {
  const { t } = useTranslation();
  const format = useFormat();
  const [transaction, ...childTransactions] = transactions;
  const emptySplitTransaction = childTransactions.find(t => t.amount === 0);
  const onClickRemainingSplit = () => {
    if (childTransactions.length === 0) {
      onSplit(transaction.id);
    } else {
      if (!emptySplitTransaction) {
        onAddSplit(transaction.id);
      } else {
        onEmptySplitFound?.(emptySplitTransaction.id);
      }
    }
  };

  return (
    <View
      data-testid="transaction-form-footer"
      style={{
        paddingLeft: styles.mobileEditingPadding,
        paddingRight: styles.mobileEditingPadding,
        paddingTop: 10,
        paddingBottom: 'calc(10px + env(safe-area-inset-bottom))',
        backgroundColor: theme.mobilePageBackground,
        gap: 8,
      }}
    >
      {isFuture && (
        <Button
          variant="normal"
          style={{ height: styles.mobileMinHeight }}
          isDisabled={!!editingField}
          onPress={onSchedule}
        >
          <SvgCalendar width={17} height={17} />
          <Text
            style={{
              ...styles.text,
              marginLeft: 6,
            }}
          >
            <Trans>Schedule</Trans>
          </Text>
        </Button>
      )}
      {transaction.error?.type === 'SplitTransactionError' ? (
        <Button
          variant="primary"
          style={{ height: styles.mobileMinHeight }}
          isDisabled={!!editingField}
          onPress={onClickRemainingSplit}
        >
          <SvgSplit width={17} height={17} />
          <Text
            style={{
              ...styles.text,
              marginLeft: 6,
            }}
          >
            {!emptySplitTransaction ? (
              <Trans>
                Add new split -{' '}
                {{
                  amount: format(
                    transaction.amount > 0
                      ? transaction.error.difference
                      : -transaction.error.difference,
                    'financial',
                  ),
                }}{' '}
                left
              </Trans>
            ) : (
              <Trans>
                Amount left:{' '}
                {{
                  amount: format(
                    transaction.amount > 0
                      ? transaction.error.difference
                      : -transaction.error.difference,
                    'financial',
                  ),
                }}
              </Trans>
            )}
          </Text>
        </Button>
      ) : !transaction.account && isCardPurchase ? (
        <Button
          variant="primary"
          style={{ height: styles.mobileMinHeight }}
          isDisabled
        >
          <SvgCreditCard width={17} height={17} />
          <Text style={{ ...styles.text, marginLeft: 6 }}>
            <Trans>Select a credit card above</Trans>
          </Text>
        </Button>
      ) : !transaction.account ? (
        <Button
          variant="primary"
          style={{ height: styles.mobileMinHeight }}
          isDisabled={!!editingField}
          onPress={() => onEditField(transaction.id, 'account')}
        >
          <SvgPiggyBank width={17} height={17} />
          <Text
            style={{
              ...styles.text,
              marginLeft: 6,
            }}
          >
            <Trans>Select account</Trans>
          </Text>
        </Button>
      ) : isTransfer && !transaction.payee ? (
        <Button
          variant="primary"
          style={{ height: styles.mobileMinHeight }}
          isDisabled
        >
          <Text style={styles.text}>
            <Trans>Escolha a conta de destino</Trans>
          </Text>
        </Button>
      ) : isAdding ? (
        <Button
          variant="primary"
          style={{ height: styles.mobileMinHeight }}
          isDisabled={!!editingField}
          onPress={onAdd}
        >
          <SvgAdd width={17} height={17} />
          <Text
            style={{
              ...styles.text,
              marginLeft: 5,
            }}
          >
            {isTransfer
              ? t('Adicionar transferência')
              : isIncome
                ? t('Add income')
                : isCardPurchase
                  ? t('Add card expense')
                  : t('Add expense')}
          </Text>
        </Button>
      ) : (
        <Button
          variant="primary"
          style={{ height: styles.mobileMinHeight }}
          isDisabled={!!editingField}
          onPress={onSave}
        >
          <SvgPencilWriteAlternate width={16} height={16} />
          <Text
            style={{
              ...styles.text,
              marginLeft: 6,
            }}
          >
            <Trans>Save changes</Trans>
          </Text>
        </Button>
      )}
    </View>
  );
}

type ChildTransactionEditProps = {
  transaction: TransactionEntity;
  negate: boolean;
  amountFocused: boolean;
  getCategory: (transaction: TransactionEntity, isOffBudget: boolean) => string;
  getPayee: (transaction: TransactionEntity) => PayeeEntity | undefined;
  getTransferAccount: (
    transaction: TransactionEntity,
  ) => AccountEntity | undefined;
  isOffBudget: boolean;
  isBudgetTransfer: (transaction: TransactionEntity) => boolean;
  onEditField: (
    id: TransactionEntity['id'],
    field: 'category' | 'payee' | 'account' | 'date' | 'amount' | 'notes',
  ) => void;
  onUpdate: <Field extends keyof TransactionEntity>(
    transaction: TransactionEntity,
    field: Field,
    value: TransactionEntity[Field],
  ) => void;
  onDelete: (id: TransactionEntity['id']) => void;
};

const ChildTransactionEdit = forwardRef<
  HTMLDivElement,
  ChildTransactionEditProps
>(
  (
    {
      transaction,
      negate,
      amountFocused,
      getCategory,
      getPayee,
      getTransferAccount,
      isOffBudget,
      isBudgetTransfer,
      onEditField,
      onUpdate,
      onDelete,
    },
    ref,
  ) => {
    const { t } = useTranslation();
    const { editingField, onRequestActiveEdit, onClearActiveEdit } =
      useSingleActiveEditForm()!;
    const noteRef = useRef<HTMLInputElement | null>(null);

    const prettyPayee = getPrettyPayee({
      t,
      transaction,
      payee: getPayee(transaction),
      transferAccount: getTransferAccount(transaction),
    });
    return (
      <View
        innerRef={ref}
        style={{
          backgroundColor: theme.tableBackground,
          borderColor:
            transaction.amount === 0
              ? theme.tableBorderSelected
              : theme.tableBorder,
          borderWidth: '1px',
          borderRadius: '5px',
          padding: '5px',
          margin: '10px',
        }}
      >
        <View data-transaction-date-row style={{ flexDirection: 'row' }}>
          <View style={{ flexBasis: '75%' }}>
            <FieldLabel title={t('Payee')} />
            <TapField
              placeholder={
                transaction.amount > 0
                  ? t('Who paid you?')
                  : t('Who did you pay?')
              }
              rightContent={dropdownChevron}
              isDisabled={
                !!editingField &&
                editingField !== getFieldName(transaction.id, 'payee')
              }
              value={prettyPayee}
              onPress={() => onEditField(transaction.id, 'payee')}
              data-testid={`payee-field-${transaction.id}`}
            />
          </View>
          <View
            style={{
              flexBasis: '25%',
            }}
          >
            <FieldLabel title={t('Amount')} style={{ padding: 0 }} />
            <SplitAmountInput
              disabled={
                !!editingField &&
                editingField !== getFieldName(transaction.id, 'amount')
              }
              value={transaction.amount}
              negate={negate}
              autoFocus={amountFocused}
              onFocus={event => {
                onRequestActiveEdit(getFieldName(transaction.id, 'amount'));

                const input = event.currentTarget as HTMLInputElement;
                input.scrollIntoView({ behavior: 'smooth', block: 'start' });
              }}
              onBlur={() => onClearActiveEdit()}
              onChange={amount => {
                onUpdate(transaction, 'amount', amount);
              }}
            />
          </View>
        </View>

        <View>
          <FieldLabel title={t('Category')} />
          <TapField
            placeholder={t('Select a category')}
            rightContent={dropdownChevron}
            textStyle={{
              ...((isOffBudget || isBudgetTransfer(transaction)) && {
                fontStyle: 'italic',
                color: theme.pageTextSubdued,
                fontWeight: 300,
              }),
            }}
            value={getCategory(transaction, isOffBudget)}
            isDisabled={
              (!!editingField &&
                editingField !== getFieldName(transaction.id, 'category')) ||
              isOffBudget ||
              isBudgetTransfer(transaction)
            }
            onPress={() => onEditField(transaction.id, 'category')}
            data-testid={`category-field-${transaction.id}`}
          />
        </View>

        <View
          data-transaction-date-chips
          style={{
            height: 64,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 8,
          }}
        >
          {[
            { label: t('Hoje'), date: monthUtils.currentDay() },
            {
              label: t('Ontem'),
              date: monthUtils.subDays(monthUtils.currentDay(), 1),
            },
            { label: t('Outros'), date: null },
          ].map(item => (
            <Button
              key={item.label}
              variant="bare"
              onPress={() => {
                if (item.date) {
                  onUpdate(transaction, 'date', item.date);
                }
              }}
              style={{
                minHeight: 40,
                minWidth: item.label === t('Outros') ? 84 : 72,
                justifyContent: 'center',
                borderRadius: 999,
                backgroundColor:
                  item.label === t('Hoje')
                    ? theme.accent
                    : theme.tableRowHeaderBackground,
                color:
                  item.label === t('Hoje')
                    ? theme.accentContrast
                    : theme.tableText,
              }}
            >
              {item.label}
            </Button>
          ))}
        </View>

        <View>
          <FieldLabel title={t('Notes')} />
          <InputField
            ref={noteRef}
            iconEnd={<NoteInsertHashButton inputRef={noteRef} />}
            placeholder={t('Add a note (optional)')}
            disabled={
              !!editingField &&
              editingField !== getFieldName(transaction.id, 'notes')
            }
            defaultValue={transaction.notes}
            onFocus={() =>
              onRequestActiveEdit(getFieldName(transaction.id, 'notes'))
            }
            onUpdate={value => onUpdate(transaction, 'notes', value)}
          />
          <NoteTagAutocomplete inputRef={noteRef} />
        </View>

        <View style={{ alignItems: 'center' }}>
          <Button
            variant="bare"
            onPress={() => onDelete(transaction.id)}
            style={{
              height: 40,
              borderWidth: 0,
              marginLeft: styles.mobileEditingPadding,
              marginRight: styles.mobileEditingPadding,
              marginTop: 10,
              backgroundColor: 'transparent',
            }}
          >
            <SvgTrash
              width={17}
              height={17}
              style={{ color: theme.errorText }}
            />
            <Text
              style={{
                color: theme.errorText,
                marginLeft: 5,
                userSelect: 'none',
              }}
            >
              <Trans>Delete split</Trans>
            </Text>
          </Button>
        </View>
      </View>
    );
  },
);

ChildTransactionEdit.displayName = 'ChildTransactionEdit';

type TransactionEditInnerProps = {
  isAdding: boolean;
  isIncome: boolean;
  isTransfer: boolean;
  isCardPurchase: boolean;
  creditCards: CreditCardEntity[];
  accounts: AccountEntity[];
  categories: CategoryEntity[];
  payees: PayeeEntity[];
  dateFormat: string;
  transactions: TransactionEntity[];
  fetchedTransactions?: TransactionEntity[];
  // Resolves to false when nothing could be written.
  onSave: (transactions: TransactionEntity[]) => Promise<boolean>;
  onUpdate: <Field extends keyof TransactionEntity>(
    transaction: TransactionEntity,
    field: Field,
    value?: TransactionEntity[Field],
  ) => void;
  onDelete: (id: TransactionEntity['id']) => void;
  onSplit: (id: TransactionEntity['id']) => void;
  onAddSplit: (id: TransactionEntity['id']) => void;
  shouldShowSaveLocation?: boolean;
  onSaveLocation?: () => void;
  onSelectNearestPayee?: () => void;
  onRequestLocation?: () => void;
  nearestPayee?: PayeeEntity | null;
};

const TransactionEditInner = memo<TransactionEditInnerProps>(
  function TransactionEditInner({
    isAdding,
    isIncome,
    isTransfer,
    isCardPurchase,
    creditCards,
    accounts,
    categories,
    payees,
    dateFormat,
    transactions: unserializedTransactions,
    fetchedTransactions,
    onSave,
    onUpdate,
    onDelete,
    onSplit,
    onAddSplit,
  }) {
    const { t } = useTranslation();
    const { showSuccess } = useQuickStatus();
    const navigate = useNavigate();
    const format = useFormat();
    const locale = useLocale();
    const dispatch = useDispatch();
    const [showHiddenCategories] = useLocalPref('budget.showHiddenCategories');
    const [upcomingLength = DEFAULT_UPCOMING_SCHEDULE_DAYS] = useSyncedPref(
      'upcomingScheduledTransactionLength',
    );
    const transactions = useMemo(
      () =>
        unserializedTransactions.map(t =>
          serializeTransaction(t, dateFormat),
        ) || [],
      [unserializedTransactions, dateFormat],
    );
    const { data: { grouped: categoryGroups } = { grouped: [] } } =
      useCategories();
    const noteRef = useRef<HTMLInputElement | null>(null);
    const [installments, setInstallments] = useState(1);
    const [descriptionError, setDescriptionError] = useState(false);
    const [categoryError, setCategoryError] = useState(false);
    const [searchParams] = useSearchParams();
    // New entries are cleared unless dated ahead, until the link or the user
    // says otherwise.
    const [clearedChoice, setClearedChoice] = useState<boolean | null>(() => {
      const cleared = searchParams.get('cleared');
      return cleared == null ? null : cleared === 'true';
    });
    // Null until the user picks, so an existing payment keeps what it has.
    const [partialChoice, setPartialChoice] = useState<boolean | null>(null);
    const [invoiceChoice, setInvoiceChoice] = useState<string | null>(null);

    useEffect(() => {
      if (window.history.length === 1) {
        window.history.replaceState(null, 'MyFinances', '/');
        window.history.pushState(null, 'Add Transaction', '/transactions/new');
      }
    }, []);

    const [transaction, ...childTransactions] = transactions;
    const accountLabel = isTransfer
      ? t('Conta de origem')
      : isIncome
        ? t('Account')
        : t('Account or credit card');
    // Read once, as the description field is: what is typed there later must
    // not be copied back as tags.
    const [selectedTags, setSelectedTags] = useState(() =>
      parseNotes(transaction.notes ?? '').flatMap(segment =>
        segment.type === 'tag' ? [segment.tag] : [],
      ),
    );
    const initialDescription = getDescriptionText(transaction.notes);
    const currentCard = creditCards.find(
      card => card.card_account_id === transaction.account,
    );
    const suggestedCategoryId = suggestCategoryFromHistory(
      transaction.payee,
      initialDescription,
      fetchedTransactions ?? unserializedTransactions,
    );

    const isNotFutureDated =
      (unserializedTransactions[0]?.date ?? '') <= monthUtils.currentDay();
    const isFuture =
      unserializedTransactions.length > 0 &&
      isFutureTransaction(unserializedTransactions[0]);

    const { editingField, onRequestActiveEdit, onClearActiveEdit } =
      useSingleActiveEditForm()!;
    const childTransactionElementRefMap = useRef<
      Record<TransactionEntity['id'], HTMLDivElement | null>
    >({});
    const hasAccountChanged = useRef(false);

    const payeesById = useMemo(() => groupById(payees), [payees]);
    const accountsById = useMemo(() => groupById(accounts), [accounts]);

    const getAccount = useCallback(
      (trans: TransactionEntity) => {
        return trans?.account ? accountsById?.[trans.account] : undefined;
      },
      [accountsById],
    );

    const getPayee = useCallback(
      (trans: TransactionEntity) => {
        return trans?.payee ? payeesById?.[trans.payee] : undefined;
      },
      [payeesById],
    );

    const getTransferAccount = useCallback(
      (trans: TransactionEntity) => {
        const payee = trans ? getPayee(trans) : null;
        return payee && payee?.transfer_acct
          ? accountsById?.[payee.transfer_acct]
          : undefined;
      },
      [accountsById, getPayee],
    );

    const isBudgetTransfer = useCallback(
      (trans: TransactionEntity) => {
        const transferAcct = trans ? getTransferAccount(trans) : null;
        return transferAcct ? !transferAcct.offbudget : false;
      },
      [getTransferAccount],
    );

    const getCategory = useCallback(
      (trans: TransactionEntity, isOffBudget: boolean) => {
        if (isOffBudget) {
          return t('Off budget');
        } else if (isBudgetTransfer(trans)) {
          return t('Transfer');
        } else {
          return lookupName(categories, trans.category) ?? '';
        }
      },
      [categories, isBudgetTransfer, t],
    );

    const transferAccount = getTransferAccount(transaction);
    // A positive entry on a card that is not a payment is a refund.
    const isRefund =
      isIncome &&
      !transferAccount &&
      (searchParams.get('type') === 'refund' || !!currentCard);
    const isCardPayment =
      !!transferAccount &&
      (!!currentCard ||
        creditCards.some(card => card.card_account_id === transferAccount.id));
    const isPartial = partialChoice ?? hasPartialPaymentTag(transaction.notes);
    const paymentCard = isCardPayment
      ? (creditCards.find(
          card => card.card_account_id === transferAccount?.id,
        ) ?? currentCard)
      : undefined;
    // The card invoice a purchase or refund on a card goes to.
    const purchaseDate =
      unserializedTransactions[0]?.date || monthUtils.currentDay();
    const invoiceCard = isTransfer || transferAccount ? undefined : currentCard;
    const invoiceMonth = invoiceCard
      ? (invoiceChoice ??
        (isAdding
          ? getDefaultInvoiceMonth(purchaseDate, invoiceCard)
          : (unserializedTransactions[0]?.invoice_month ??
            getInvoiceMonth(purchaseDate, invoiceCard))))
      : null;
    // Refunds take back an expense, so they use expense categories.
    const isIncomeCategory = isIncome && !isRefund;
    const isWrongType = (categoryId: string) => {
      const category = categories.find(item => item.id === categoryId);
      return !!category && !!category.is_income !== isIncomeCategory;
    };

    const invoiceTimingLabels = {
      past: t('Fatura passada'),
      current: t('Fatura atual'),
      future: t('Fatura futura'),
    };

    // Coming from "pay invoice", where the card is already known.
    const isInvoicePayment =
      isTransfer && isCardPayment && !!searchParams.get('card');

    // Transfers have a ready-made description that can be edited.
    const transferDescription = paymentCard
      ? t('Pagamento fatura cartão {{name}}', {
          name: paymentCard.name.replace(/^cart[aã]o\s+/i, ''),
        })
      : isTransfer || getTransferAccount(transaction)
        ? t('Transferência entre contas')
        : '';

    // Every income and expense needs a category. Transfers and accounts outside
    // the budget can't have one.
    const isMissingCategory = unserializedTransactions.some(
      item =>
        !item.is_parent &&
        (!item.category || (isAdding && isWrongType(item.category))) &&
        !isTransfer &&
        !getTransferAccount(item) &&
        !accountsById?.[item.account]?.offbudget,
    );

    const isSaving = useRef(false);

    const onSaveInner = async () => {
      if (isMissingCategory) {
        setCategoryError(true);
        dispatch(
          addNotification({
            notification: {
              type: 'error',
              message: t('Escolha uma categoria'),
            },
          }),
        );
        return;
      }
      if (
        !transferDescription &&
        !(noteRef.current?.value ?? initialDescription).trim() &&
        !lookupName(categories, transaction.category)
      ) {
        setDescriptionError(true);
        noteRef.current?.focus();
        return;
      }
      if (!unserializedTransactions[0]?.account) {
        dispatch(
          addNotification({
            notification: {
              type: 'error',
              message: t('Account is a required field'),
            },
          }),
        );
        return;
      }

      // Stays on the screen when the entry could not be written, so what was
      // typed is not lost, and ignores a second tap while it is being written.
      const saveAndLeave = async (list: TransactionEntity[]) => {
        if (isSaving.current) {
          return;
        }
        isSaving.current = true;
        try {
          if (await onSave(list)) {
            if (isAdding) {
              await advanceConfirmedSchedule(list[0]);
            }
            void navigate('/accounts/all');
          }
        } finally {
          isSaving.current = false;
        }
      };

      // Saving an occurrence of a fixed entry moves it on to the next one,
      // unless it is left unconfirmed on a day already reached.
      const advanceConfirmedSchedule = async (saved?: TransactionEntity) => {
        const id = searchParams.get('schedule');
        const due = searchParams.get('due');
        const isAhead = !!due && due > monthUtils.currentDay();
        if (!id || !saved || !(saved.cleared || isAhead)) {
          return;
        }
        try {
          await send('schedule/skip-next-date', { id });
        } catch (error) {
          console.error('Unable to advance the fixed entry:', error);
          dispatch(
            addNotification({
              notification: getErrorNotification({
                title: t('Lançamento salvo, mas o fixo não avançou'),
                expected: t('o lançamento fixo passar para o próximo mês.'),
                actual: t(
                  'O lançamento foi salvo. O fixo pode aparecer de novo como não efetivado.',
                ),
                error,
              }),
            }),
          );
        }
      };

      const onConfirmSave = (scope: 'one' | 'all' = 'one') => {
        let transactionsToSave = fillBlankDescriptions(
          unserializedTransactions,
          categories,
          transferDescription,
        );
        if (isAdding) {
          const isCleared = clearedChoice ?? isNotFutureDated;
          transactionsToSave = transactionsToSave.map(item => ({
            ...item,
            cleared: isCleared,
          }));
        }
        if (partialChoice != null) {
          transactionsToSave = transactionsToSave.map(item => ({
            ...item,
            notes: setPartialPaymentTag(item.notes, partialChoice),
          }));
        }
        // A purchase that is moved to another invoice keeps its date.
        if (
          invoiceCard &&
          invoiceMonth &&
          (isAdding || invoiceChoice != null)
        ) {
          transactionsToSave = transactionsToSave.map(item => ({
            ...item,
            invoice_month: toStoredInvoiceMonth(
              invoiceMonth,
              item.date,
              invoiceCard,
            ),
          }));
        }
        const isHidden = !!transactionsToSave[0]?.hide_from_totals;
        transactionsToSave = transactionsToSave.map(item => ({
          ...item,
          hide_from_totals: isHidden,
        }));
        if (isAdding) {
          transactionsToSave = realizeTempTransactions(transactionsToSave);
        }

        const base = transactionsToSave[0];
        if (!isAdding && scope === 'all') {
          const installmentInfo = parseInstallmentInfo(base.notes);
          if (installmentInfo) {
            void (async () => {
              const { data } = await aqlQuery(
                q('transactions')
                  .filter({
                    notes: {
                      $like: `%[installment:${installmentInfo.groupId}:%`,
                    },
                  })
                  .select('*'),
              );
              const siblings = (data as TransactionEntity[]).filter(
                transaction =>
                  parseInstallmentInfo(transaction.notes)?.groupId ===
                  installmentInfo.groupId,
              );
              await saveAndLeave(
                applyInstallmentEdit({
                  siblings,
                  edited: base,
                  original:
                    fetchedTransactions?.find(
                      transaction => transaction.id === base.id,
                    ) ?? null,
                  info: installmentInfo,
                  invoice:
                    invoiceCard && invoiceMonth
                      ? {
                          card: invoiceCard,
                          month: invoiceMonth,
                          isChosen: invoiceChoice != null,
                        }
                      : undefined,
                }),
              );
            })();
            return;
          }
        }

        if (
          isAdding &&
          (isCardPurchase || currentCard) &&
          installments > 1 &&
          base &&
          !base.is_parent
        ) {
          const installmentCard =
            currentCard ??
            creditCards.find(card => card.card_account_id === base.account) ??
            creditCards[0];
          if (installmentCard?.closing_day == null) {
            void saveAndLeave([base]);
            return;
          }
          const totalCents = Math.abs(base.amount);
          const installmentAmounts = splitInstallmentAmounts(
            totalCents,
            installments,
          );
          const installmentGroupId = uuidv4();
          const installmentDates = getInstallmentScheduleDates(
            base.date,
            installmentCard.closing_day,
            installments,
          );
          transactionsToSave = Array.from(
            { length: installments },
            (_, index) => {
              const installmentDate = parseISO(
                installmentDates[index] ?? base.date,
              );
              return realizeTempTransactions([
                {
                  ...base,
                  id: `temp-${index}-${base.id}`,
                  amount: -(installmentAmounts[index] ?? 0),
                  date: formatDate(installmentDate, 'yyyy-MM-dd'),
                  invoice_month:
                    invoiceCard && invoiceMonth
                      ? toStoredInvoiceMonth(
                          monthUtils.addMonths(invoiceMonth, index),
                          formatDate(installmentDate, 'yyyy-MM-dd'),
                          invoiceCard,
                        )
                      : null,
                  notes: addInstallmentMarker(
                    base.notes,
                    installmentGroupId,
                    index + 1,
                    installments,
                  ),
                },
              ])[0];
            },
          );
        }

        void saveAndLeave(transactionsToSave);
      };

      const installmentInfo = isAdding
        ? null
        : parseInstallmentInfo(unserializedTransactions[0]?.notes);
      if (installmentInfo) {
        dispatch(
          pushModal({
            modal: {
              name: 'confirm-transaction-edit',
              options: {
                confirmReason: 'editInstallment',
                onConfirm: () => onConfirmSave('one'),
                onConfirmAll: () => onConfirmSave('all'),
              },
            },
          }),
        );
        return;
      }

      if (unserializedTransactions.some(t => t.reconciled)) {
        // On mobile any save gives the warning.
        // On the web only certain changes trigger a warning.
        // Should we bring that here as well? Or does the nature of the editing form
        // make this more appropriate?
        dispatch(
          pushModal({
            modal: {
              name: 'confirm-transaction-edit',
              options: {
                onConfirm: onConfirmSave,
                confirmReason: 'editReconciled',
              },
            },
          }),
        );
      } else {
        const transferIds = unserializedTransactions
          .map(t => t.transfer_id)
          .filter((id): id is string => id != null);

        if (transferIds.length > 0) {
          const { data } = await aqlQuery(
            q('transactions')
              .filter({
                id: { $oneof: transferIds },
                reconciled: true,
              })
              .select('id'),
          );
          if ((data as TransactionEntity[]).length > 0) {
            dispatch(
              pushModal({
                modal: {
                  name: 'confirm-transaction-edit',
                  options: {
                    onConfirm: onConfirmSave,
                    confirmReason: 'batchEditWithReconciledTransfer',
                  },
                },
              }),
            );
          } else {
            onConfirmSave();
          }
        } else {
          onConfirmSave();
        }
      }
    };

    const onSchedule = useCallback(async () => {
      const [unserializedTransaction] = unserializedTransactions;

      if (!unserializedTransaction.account) {
        dispatch(
          addNotification({
            notification: {
              type: 'error',
              message: t('Account is a required field'),
            },
          }),
        );
        return;
      }

      // Already linked to a schedule; keep it as a transaction.
      if (unserializedTransaction.schedule) {
        return;
      }

      const transactionForSchedule = unserializedTransaction.is_parent
        ? {
            ...unserializedTransaction,
            subtransactions: unserializedTransactions.filter(
              t => t.is_child && t.parent_id === unserializedTransaction.id,
            ),
          }
        : unserializedTransaction;

      const createSchedule = async () => {
        try {
          await createSingleTimeScheduleFromTransaction(transactionForSchedule);
        } catch {
          dispatch(
            addNotification({
              notification: {
                type: 'error',
                message: t('Failed to create schedule'),
              },
            }),
          );
          return;
        }

        try {
          if (
            !isAdding &&
            unserializedTransaction.id &&
            !unserializedTransaction.id.startsWith('temp')
          ) {
            await send('transaction-delete', {
              id: unserializedTransaction.id,
            });
          }
        } catch {
          dispatch(
            addNotification({
              notification: {
                type: 'error',
                message: t(
                  'Schedule created, but the original transaction could not be deleted',
                ),
              },
            }),
          );
          void navigate(-1);
          return;
        }

        dispatch(
          addNotification({
            notification: {
              type: 'message',
              message: t('Schedule created successfully'),
            },
          }),
        );
        void navigate(-1);
      };

      const { isBeyondWindow, daysUntilTransaction, upcomingDays } =
        calculateFutureTransactionInfo(transactionForSchedule, upcomingLength);

      if (isBeyondWindow) {
        dispatch(
          pushModal({
            modal: {
              name: 'convert-to-schedule',
              options: {
                daysUntilTransaction,
                upcomingDays,
                onConfirm: createSchedule,
              },
            },
          }),
        );
      } else {
        await createSchedule();
      }
    }, [
      isAdding,
      dispatch,
      navigate,
      unserializedTransactions,
      upcomingLength,
      t,
    ]);

    const onUpdateInner = useCallback(
      async <Field extends keyof TransactionEntity>(
        serializedTransaction: TransactionEntity,
        name: Field,
        value: TransactionEntity[Field] | null,
      ) => {
        const newTransaction = { ...serializedTransaction, [name]: value };
        onUpdate(newTransaction, name);
        onClearActiveEdit();

        if (name === 'account') {
          hasAccountChanged.current = serializedTransaction.account !== value;
        }
      },
      [onClearActiveEdit, onUpdate],
    );

    const onUnlockReconciledInner = useCallback(
      (serializedTransaction: TransactionEntity) => {
        dispatch(
          pushModal({
            modal: {
              name: 'confirm-transaction-edit',
              options: {
                confirmReason: 'unlockReconciled',
                onConfirm: () => {
                  void onUpdateInner(
                    serializedTransaction,
                    'reconciled',
                    false,
                  );
                },
              },
            },
          }),
        );
      },
      [dispatch, onUpdateInner],
    );

    const onTotalAmountUpdate = useCallback(
      (value: number) => {
        if (transaction.amount !== value) {
          void onUpdateInner(transaction, 'amount', value);
        }
      },
      [onUpdateInner, transaction],
    );

    const onEditFieldInner = useCallback(
      (
        transactionId: TransactionEntity['id'],
        name: 'category' | 'payee' | 'account' | 'date' | 'amount' | 'notes',
      ) => {
        onRequestActiveEdit?.(getFieldName(transaction.id, name), () => {
          const transactionToEdit = transactions.find(
            t => t.id === transactionId,
          );
          const unserializedTransaction = unserializedTransactions.find(
            t => t.id === transactionId,
          );

          if (!unserializedTransaction || !transactionToEdit) {
            throw new Error(`Transaction ${transactionId} not found`);
          }

          switch (name) {
            case 'category':
              dispatch(
                pushModal({
                  modal: {
                    name: 'category-autocomplete',
                    options: {
                      simple: true,
                      categoryGroups: categoryGroups.filter(
                        group => !!group.is_income === isIncomeCategory,
                      ),
                      showHiddenCategories,
                      showNoneOption: true,
                      month: monthUtils.monthFromDate(
                        unserializedTransaction.date,
                      ),
                      onSelect: categoryId => {
                        void onUpdateInner(
                          transactionToEdit,
                          name,
                          categoryId as TransactionEntity['category'],
                        );
                      },
                      onClose: () => {
                        onClearActiveEdit();
                      },
                    },
                  },
                }),
              );
              break;
            case 'account':
              dispatch(
                pushModal({
                  modal: {
                    name: 'account-autocomplete',
                    options: {
                      onSelect: accountId => {
                        void onUpdateInner(transactionToEdit, name, accountId);
                      },
                      hiddenAccounts: creditCards
                        .map(card => card.card_account_id)
                        .filter(
                          (accountId): accountId is string => accountId != null,
                        ),
                      onClose: () => {
                        onClearActiveEdit();
                      },
                    },
                  },
                }),
              );
              break;
            case 'payee':
              dispatch(
                pushModal({
                  modal: {
                    name: 'payee-autocomplete',
                    options: {
                      showNoneOption: !!transactionToEdit.payee,
                      onSelect: payeeId => {
                        void onUpdateInner(transactionToEdit, name, payeeId);
                      },
                      onClose: () => {
                        onClearActiveEdit();
                      },
                    },
                  },
                }),
              );
              break;
            default:
              dispatch(
                pushModal({
                  modal: {
                    name: 'edit-field',
                    options: {
                      name,
                      onSubmit: (name, value) => {
                        if (typeof value === 'object' && 'useRegex' in value) {
                          void onUpdateInner(
                            transactionToEdit,
                            name,
                            applyFindReplace(
                              transactionToEdit.notes,
                              value.find,
                              value.replace,
                              value.useRegex,
                            ),
                          );
                        } else {
                          void onUpdateInner(transactionToEdit, name, value);
                        }
                      },
                      onClose: () => {
                        onClearActiveEdit();
                      },
                    },
                  },
                }),
              );
              break;
          }
        });
      },
      [
        categoryGroups,
        dispatch,
        onUpdateInner,
        onClearActiveEdit,
        onRequestActiveEdit,
        transaction.id,
        transactions,
        unserializedTransactions,
        showHiddenCategories,
        creditCards,
        isIncomeCategory,
      ],
    );

    const onDeleteInner = useCallback(
      async (id: TransactionEntity['id']) => {
        const [parentTransaction] = unserializedTransactions;
        const targetTransaction =
          unserializedTransactions.find(t => t.id === id) ?? parentTransaction;

        const onConfirmDelete = () => {
          dispatch(
            pushModal({
              modal: {
                name: 'confirm-delete',
                options: {
                  message: t(
                    'Are you sure you want to delete the transaction?',
                  ),
                  onConfirm: () => {
                    onDelete(id);
                    showSuccess(t('Transação excluída com sucesso'));

                    if (parentTransaction.id !== id) {
                      // Only a child transaction was deleted.
                      onClearActiveEdit();
                      return;
                    }

                    void navigate(-1);
                  },
                },
              },
            }),
          );
        };

        if (targetTransaction.reconciled) {
          dispatch(
            pushModal({
              modal: {
                name: 'confirm-transaction-edit',
                options: {
                  onConfirm: onConfirmDelete,
                  confirmReason: 'deleteReconciled',
                },
              },
            }),
          );
        } else if (targetTransaction.transfer_id) {
          const { data } = await aqlQuery(
            q('transactions')
              .filter({
                id: targetTransaction.transfer_id,
                reconciled: true,
              })
              .select('id'),
          );
          if ((data as TransactionEntity[]).length > 0) {
            dispatch(
              pushModal({
                modal: {
                  name: 'confirm-transaction-edit',
                  options: {
                    onConfirm: onConfirmDelete,
                    confirmReason: 'batchDeleteWithReconciledTransfer',
                  },
                },
              }),
            );
          } else {
            onConfirmDelete();
          }
        } else {
          onConfirmDelete();
        }
      },
      [
        dispatch,
        navigate,
        onClearActiveEdit,
        onDelete,
        unserializedTransactions,
        t,
        showSuccess,
      ],
    );

    const scrollChildTransactionIntoView = useCallback(
      (id: TransactionEntity['id']) => {
        const childTransactionEditElement =
          childTransactionElementRefMap.current?.[id];
        childTransactionEditElement?.scrollIntoView({
          behavior: 'smooth',
        });
      },
      [],
    );

    const onEmptySplitFound = useCallback(
      (id: TransactionEntity['id']) => {
        scrollChildTransactionIntoView(id);
      },
      [scrollChildTransactionIntoView],
    );

    const account = getAccount(transaction);
    const isOffBudget = account ? !!account.offbudget : false;

    const [referenceDate] = useState(() => new Date());
    const transactionDate = parseDate(
      transaction.date,
      dateFormat,
      referenceDate,
    );
    const dateDefaultValue = monthUtils.dayFromDate(transactionDate);

    return (
      <Page
        header={
          <MobilePageHeader
            title={
              isInvoicePayment
                ? t('Pagamento de fatura')
                : isTransfer
                  ? t('Nova transferência')
                  : isRefund
                    ? t('Estorno no cartão')
                    : isCardPurchase
                      ? t('Nova despesa cartão')
                      : isIncome
                        ? t('Nova receita')
                        : isAdding
                          ? t('Nova despesa')
                          : t('Transaction')
            }
            leftContent={<MobileBackButton />}
          />
        }
        footer={
          <Footer
            transactions={transactions}
            isAdding={isAdding}
            onAdd={onSaveInner}
            onSave={onSaveInner}
            onSchedule={onSchedule}
            onSplit={onSplit}
            onAddSplit={onAddSplit}
            onEmptySplitFound={onEmptySplitFound}
            editingField={editingField}
            isFuture={isFuture}
            onEditField={onEditFieldInner}
            isCardPurchase={isCardPurchase}
            isIncome={isIncome}
            isTransfer={isTransfer}
          />
        }
        padding={0}
      >
        <View
          data-testid="transaction-form"
          data-transaction-type={isIncome ? 'income' : 'expense'}
          style={{ flexShrink: 0, paddingBottom: 12 }}
        >
          <View>
            <FieldLabel
              title={
                isInvoicePayment
                  ? t('Valor do pagamento')
                  : isTransfer
                    ? t('Valor da transferência')
                    : isIncome
                      ? t('Valor da receita')
                      : isCardPurchase
                        ? t('Valor da despesa cartão')
                        : t('Valor da despesa')
              }
            />
            <View
              data-transaction-header-value
              style={{
                ...mobileFieldStyle,
                width: 'auto',
                alignItems: 'center',
                justifyContent: 'center',
                margin: `0 ${styles.mobileEditingPadding}px`,
                padding: 8,
              }}
            >
              <AmountInput
                value={transaction.amount}
                negate={!isIncome}
                disabled={
                  !!editingField &&
                  editingField !== getFieldName(transaction.id, 'amount')
                }
                // An amount already filled in, such as a fixed entry being
                // confirmed, is ready to save without the keyboard.
                autoFocus={isAdding && transaction.amount === 0}
                disableNativeAutoFocusOnIOS
                onFocus={() =>
                  onRequestActiveEdit(getFieldName(transaction.id, 'amount'))
                }
                onBlur={() => onClearActiveEdit()}
                onChange={onTotalAmountUpdate}
                variant="large"
                style={{
                  fontSize: 32,
                  lineHeight: '36px',
                  color: isTransfer
                    ? theme.formInputText
                    : isIncome
                      ? theme.reportsNumberPositive
                      : theme.reportsNumberNegative,
                  border: 0,
                  minHeight: 36,
                }}
              />
              {invoiceCard && invoiceMonth && !transaction.is_parent && (
                <Text
                  data-testid="invoice-reference"
                  style={{ fontSize: 12, color: theme.pageTextSubdued }}
                >
                  (
                  {
                    invoiceTimingLabels[
                      getInvoiceTiming(invoiceMonth, invoiceCard)
                    ]
                  }{' '}
                  ·{' '}
                  {monthUtils.format(
                    getInvoiceDates(invoiceMonth, invoiceCard).dueDate,
                    'MMM/yyyy',
                    locale,
                  )}
                  )
                </Text>
              )}
            </View>
          </View>

          <View>
            <FieldLabel title={t('Description')} style={{ marginTop: 10 }} />
            <InputField
              ref={noteRef}
              key={transferDescription || 'entry'}
              required={
                !transferDescription &&
                !lookupName(categories, transaction.category)
              }
              aria-invalid={descriptionError}
              aria-label={t('Description')}
              placeholder={t('Add a description')}
              disabled={
                !!editingField &&
                editingField !== getFieldName(transaction.id, 'notes')
              }
              defaultValue={initialDescription || transferDescription}
              onFocus={() =>
                onRequestActiveEdit(getFieldName(transaction.id, 'notes'))
              }
              onBlur={() => onClearActiveEdit()}
              onChange={event => {
                if (event.currentTarget.value.trim()) {
                  setDescriptionError(false);
                }
                const tags = formatTags(selectedTags.join(' '));
                void onUpdateInner(
                  transaction,
                  'notes',
                  [event.currentTarget.value, tags].filter(Boolean).join(' '),
                );
              }}
            />
            {descriptionError && (
              <Text
                role="alert"
                style={{ color: theme.errorText, margin: '4px 8px' }}
              >
                {transaction.is_parent ? (
                  <Trans>Descrição obrigatória</Trans>
                ) : (
                  <Trans>
                    Informe uma descrição ou escolha uma subcategoria
                  </Trans>
                )}
              </Text>
            )}
          </View>

          <View style={{ margin: `0 ${styles.mobileEditingPadding}px` }}>
            <FieldLabel title={accountLabel} style={{ padding: 0 }} />
            <MobileSelect
              label={accountLabel}
              data-testid="account-field"
              placeholder={t('Select an account')}
              value={transaction.account ?? ''}
              disabled={!!editingField}
              onChange={accountId => {
                setInstallments(1);
                void onUpdateInner(transaction, 'account', accountId || null);
              }}
              groups={getAccountGroups(
                accounts.filter(item => {
                  const card = creditCards.find(
                    candidate => candidate.card_account_id === item.id,
                  );
                  if (card) {
                    return (
                      (!isIncome || isRefund) &&
                      !isTransfer &&
                      (!card.tombstone || item.id === transaction.account)
                    );
                  }
                  return (
                    !isRefund &&
                    (!item.closed || item.id === transaction.account)
                  );
                }),
                creditCards,
                { accounts: t('Accounts'), cards: t('Credit cards') },
              )}
            />
            {isTransfer && !isInvoicePayment && (
              <>
                <FieldLabel
                  title={t('Conta de destino')}
                  style={{ padding: 0 }}
                />
                <MobileSelect
                  label={t('Conta de destino')}
                  placeholder={t('Select an account')}
                  value={getTransferAccount(transaction)?.id ?? ''}
                  disabled={!!editingField}
                  onChange={accountId => {
                    const payee = payees.find(
                      item => item.transfer_acct === accountId,
                    );
                    void onUpdateInner(transaction, 'payee', payee?.id ?? null);
                  }}
                  groups={getAccountGroups(
                    accounts.filter(
                      item => !item.closed && item.id !== transaction.account,
                    ),
                    creditCards,
                    { accounts: t('Accounts'), cards: t('Credit cards') },
                  )}
                />
              </>
            )}
            {isCardPayment && (
              <View
                data-testid="card-payment-kind"
                style={{ gap: 4, marginTop: 10 }}
              >
                <FieldLabel
                  title={t('Se sobrar valor na fatura')}
                  style={{ padding: 0 }}
                />
                {[
                  {
                    value: false,
                    label: t('Adiantamento: o resto fica nesta fatura'),
                  },
                  {
                    value: true,
                    label: t('Parcial: o resto vai para a próxima fatura'),
                  },
                ].map(option => (
                  <Button
                    key={String(option.value)}
                    variant={option.value === isPartial ? 'primary' : 'normal'}
                    aria-pressed={option.value === isPartial}
                    onPress={() => setPartialChoice(option.value)}
                    style={{ minHeight: 40 }}
                  >
                    {option.label}
                  </Button>
                ))}
              </View>
            )}
            {invoiceCard && invoiceMonth && !transaction.is_parent && (
              <View style={{ marginTop: 10 }}>
                <FieldLabel title={t('Fatura')} style={{ padding: 0 }} />
                <MobileSelect
                  label={t('Fatura')}
                  value={invoiceMonth}
                  onChange={setInvoiceChoice}
                  groups={[
                    {
                      options: getInvoiceMonthOptions(
                        invoiceMonth,
                        invoiceCard,
                        purchaseDate,
                      ).map(month => {
                        const { dueDate } = getInvoiceDates(month, invoiceCard);
                        return {
                          value: month,
                          label: t('{{month}} · vence {{date}}', {
                            month: titleFirst(
                              monthUtils.format(dueDate, 'MMMM yyyy', locale),
                            ),
                            date: formatInvoiceDateBR(dueDate),
                          }),
                          detail:
                            invoiceTimingLabels[
                              getInvoiceTiming(month, invoiceCard)
                            ],
                        };
                      }),
                    },
                  ]}
                />
              </View>
            )}
          </View>

          {!transaction.is_parent && !isTransfer && (
            <View>
              <FieldLabel title={t('Category')} style={{ marginTop: 10 }} />
              <TapField
                placeholder={t('Select a category')}
                rightContent={dropdownChevron}
                style={{
                  ...((isOffBudget || isBudgetTransfer(transaction)) && {
                    fontStyle: 'italic',
                    color: theme.pageTextSubdued,
                    fontWeight: 300,
                  }),
                }}
                value={getCategory(transaction, isOffBudget)}
                isDisabled={
                  (!!editingField &&
                    editingField !==
                      getFieldName(transaction.id, 'category')) ||
                  isOffBudget ||
                  isBudgetTransfer(transaction)
                }
                onPress={() => onEditFieldInner(transaction.id, 'category')}
                data-testid="category-field"
              />
              {categoryError && isMissingCategory && (
                <Text
                  role="alert"
                  style={{ color: theme.errorText, margin: '4px 8px' }}
                >
                  <Trans>Escolha uma categoria</Trans>
                </Text>
              )}
            </View>
          )}

          {isCardPurchase && isAdding && !isRefund && (
            <View data-transaction-details>
              <View
                style={{
                  margin: `10px ${styles.mobileEditingPadding}px 0`,
                  padding: '0 12px',
                  minHeight: styles.mobileMinHeight,
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  borderRadius: 8,
                  backgroundColor: theme.formInputBackground,
                }}
              >
                <Text style={{ fontWeight: 600 }}>
                  <Trans>Parcelado</Trans>
                </Text>
                <ToggleField
                  id="card-installments"
                  isOn={installments > 1}
                  onToggle={isOn => setInstallments(isOn ? 2 : 1)}
                />
              </View>
              {installments > 1 && (
                <View
                  style={{ margin: `10px ${styles.mobileEditingPadding}px 0` }}
                >
                  <MobileSelect
                    label={t('Parcelas')}
                    value={String(installments)}
                    onChange={count =>
                      setInstallments(Number.parseInt(count, 10))
                    }
                    groups={[
                      {
                        options: Array.from(
                          { length: 24 },
                          (_, index) => index + 2,
                        ).map(count => {
                          // Rounded: the cents left over go on the last one.
                          const share = Math.round(
                            amountToInteger(
                              Math.abs(Number(transaction.amount) || 0),
                            ) / count,
                          );
                          return {
                            value: String(count),
                            label: share
                              ? t('{{number}} parcelas de {{value}}', {
                                  number: count,
                                  value: formatAccountAmount(share, format),
                                })
                              : t('{{count}} parcelas', { count }),
                          };
                        }),
                      },
                    ]}
                  />
                </View>
              )}
            </View>
          )}

          {suggestedCategoryId &&
            !isWrongType(suggestedCategoryId) &&
            suggestedCategoryId !== transaction.category && (
              <View style={{ margin: '4px 8px 0' }}>
                <Button
                  variant="bare"
                  onPress={() =>
                    void onUpdateInner(
                      transaction,
                      'category',
                      suggestedCategoryId,
                    )
                  }
                  style={{
                    minHeight: 36,
                    justifyContent: 'center',
                    color: theme.accentText,
                  }}
                >
                  <Trans>Usar categoria sugerida</Trans>
                </Button>
              </View>
            )}

          {childTransactions.map((childTrans, i, arr) => (
            <ChildTransactionEdit
              key={childTrans.id}
              transaction={childTrans}
              negate={transaction.amount <= 0}
              amountFocused={arr.findIndex(c => c.amount === 0) === i}
              ref={r => {
                childTransactionElementRefMap.current = {
                  ...childTransactionElementRefMap.current,
                  [childTrans.id]: r,
                };
              }}
              isOffBudget={isOffBudget}
              getCategory={getCategory}
              getPayee={getPayee}
              getTransferAccount={getTransferAccount}
              isBudgetTransfer={isBudgetTransfer}
              onUpdate={onUpdateInner}
              onEditField={onEditFieldInner}
              onDelete={onDeleteInner}
            />
          ))}

          <View style={{ flexDirection: 'row' }}>
            <View style={{ flex: 1 }}>
              <FieldLabel title={t('Date')} style={{ marginTop: 10 }} />
              <View style={{ margin: `0 ${styles.mobileEditingPadding}px` }}>
                <DateField
                  label={t('Date')}
                  value={dateDefaultValue}
                  disabled={
                    !!editingField &&
                    editingField !== getFieldName(transaction.id, 'date')
                  }
                  onChange={day =>
                    void onUpdateInner(
                      transaction,
                      'date',
                      formatDate(parseISO(day), dateFormat),
                    )
                  }
                />
              </View>
            </View>
            {transaction.reconciled ? (
              <View style={{ alignItems: 'center' }}>
                <FieldLabel title={t('Reconciled')} style={{ marginTop: 10 }} />
                <ToggleField
                  id="reconciled"
                  isOn
                  onToggle={() => onUnlockReconciledInner(transaction)}
                />
              </View>
            ) : (
              <View style={{ alignItems: 'center' }}>
                <FieldLabel title={t('Cleared')} style={{ marginTop: 10 }} />
                <ToggleField
                  id="cleared"
                  isOn={
                    isAdding
                      ? (clearedChoice ?? isNotFutureDated)
                      : !!transaction.cleared
                  }
                  onToggle={on => {
                    setClearedChoice(on);
                    void onUpdateInner(transaction, 'cleared', on);
                  }}
                />
              </View>
            )}
          </View>

          {!isTransfer &&
            !transferAccount &&
            !transaction.starting_balance_flag && (
              <label
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  minHeight: 44,
                  margin: `8px ${styles.mobileEditingPadding}px 0`,
                }}
              >
                <Checkbox
                  checked={!transaction.hide_from_totals}
                  disabled={!!editingField}
                  onChange={() =>
                    void onUpdateInner(
                      transaction,
                      'hide_from_totals',
                      !transaction.hide_from_totals,
                    )
                  }
                />
                <Trans>Aparecer no total</Trans>
              </label>
            )}

          <View data-transaction-tags>
            <FieldLabel title={t('Tags')} style={{ marginTop: 10 }} />
            <View style={{ margin: `0 ${styles.mobileEditingPadding}px` }}>
              <TagPicker
                value={selectedTags}
                disabled={!!editingField}
                onChange={next => {
                  setSelectedTags(next);
                  void onUpdateInner(
                    transaction,
                    'notes',
                    [noteRef.current?.value ?? '', formatTags(next.join(' '))]
                      .filter(Boolean)
                      .join(' '),
                  );
                }}
              />
            </View>
          </View>

          {!isAdding && (
            <View style={{ alignItems: 'center' }}>
              <Button
                variant="bare"
                onPress={() => onDeleteInner(transaction.id)}
                style={{
                  height: 40,
                  borderWidth: 0,
                  marginLeft: styles.mobileEditingPadding,
                  marginRight: styles.mobileEditingPadding,
                  marginTop: 10,
                  backgroundColor: 'transparent',
                }}
              >
                <SvgTrash
                  width={17}
                  height={17}
                  style={{ color: theme.errorText }}
                />
                <Text
                  style={{
                    color: theme.errorText,
                    marginLeft: 5,
                    userSelect: 'none',
                  }}
                >
                  <Trans>Delete transaction</Trans>
                </Text>
              </Button>
            </View>
          )}
        </View>
      </Page>
    );
  },
);

function isTemporary(transaction: TransactionEntity) {
  return transaction.id.indexOf('temp') === 0;
}

type TransactionEditUnconnectedProps = {
  categories: CategoryEntity[];
  accounts: AccountEntity[];
  creditCards: CreditCardEntity[];
  payees: PayeeEntity[];
  lastTransaction: TransactionEntity | null;
  dateFormat: string;
};

function TransactionEditUnconnected({
  categories,
  accounts,
  creditCards,
  payees,
  lastTransaction,
  dateFormat,
}: TransactionEditUnconnectedProps) {
  const { t } = useTranslation();
  const { showSuccess, showError } = useQuickStatus();
  const { transactionId } = useParams();
  const { state: locationState } = useLocation();
  const [searchParams] = useSearchParams();
  const dispatch = useDispatch();
  const updatePayeeLocationMutation = useSavePayeeLocationMutation();
  const navigate = useNavigate();
  const [transactions, setTransactions] = useState<TransactionEntity[]>([]);
  const [fetchedTransactions, setFetchedTransactions] = useState<
    TransactionEntity[]
  >([]);
  const transactionsRef = useRef(transactions);
  useLayoutEffect(() => {
    transactionsRef.current = transactions;
  }, [transactions]);
  const isAdding = useRef(false);
  const isDeleted = useRef(false);
  const [learnCategories = 'true'] = useSyncedPref('learn-categories');
  const isLearnCategoriesEnabled = String(learnCategories) === 'true';

  const searchParamCategory = useMemo(
    () => categories.find(c => c.name === searchParams.get('category'))?.id,
    [categories, searchParams],
  );
  const searchParamAccount = useMemo(
    () =>
      accounts.find(a => a.id === searchParams.get('account'))?.id ??
      accounts.find(a => a.name === searchParams.get('account'))?.id,
    [accounts, searchParams],
  );
  const searchParamCard = useMemo(
    () =>
      creditCards.find(
        card => card.id === searchParams.get('card') && !card.tombstone,
      ),
    [creditCards, searchParams],
  );
  const searchParamPayee = useMemo(() => {
    if (searchParams.get('type') === 'transfer' && searchParamCard) {
      return payees.find(
        payee => payee.transfer_acct === searchParamCard.card_account_id,
      )?.id;
    }
    return payees.find(p => p.name === searchParams.get('payee'))?.id;
  }, [payees, searchParamCard, searchParams]);

  const {
    isGranted: isLocationGranted,
    isPending: shouldPromptLocation,
    requestPermission,
  } = useLocationPermission();
  const { data: nearbyPayees = [] } = useNearbyPayees({
    enabled: isLocationGranted,
  });
  const [shouldShowSaveLocation, setShouldShowSaveLocation] = useState(false);
  const nearestPayee = nearbyPayees[0]?.payee ?? null;

  useEffect(() => {
    let unmounted = false;

    async function fetchTransaction() {
      // Query for the transaction based on the ID with grouped splits.
      //
      // This means if the transaction in question is a split transaction, its
      // subtransactions will be returned in the `substransactions` property on
      // the parent transaction.
      //
      // The edit item components expect to work with a flat array of
      // transactions when handling splits, so we call ungroupTransactions to
      // flatten parent and children into one array.
      const { data } = await aqlQuery(
        q('transactions')
          .filter({ id: transactionId })
          .select('*')
          .options({ splits: 'grouped' }),
      );

      if (!unmounted) {
        const fetchedTransactions = ungroupTransactions(data);
        setTransactions(fetchedTransactions);
        setFetchedTransactions(fetchedTransactions);
      }
    }
    if (transactionId !== 'new') {
      void fetchTransaction();
    } else {
      isAdding.current = true;
    }

    return () => {
      unmounted = true;
    };
  }, [transactionId]);

  useEffect(() => {
    if (!isLocationGranted) {
      setShouldShowSaveLocation(false);
    }
  }, [isLocationGranted]);

  useEffect(() => {
    if (isAdding.current) {
      const amount = amountToInteger(
        parseFloat(searchParams.get('amount') || '') || 0,
      );
      setTransactions([
        {
          id: 'temp',
          date: (() => {
            const dateParam = searchParams.get('date') || '';
            if (!isNaN(Date.parse(dateParam))) {
              return dateParam;
            }
            return lastTransaction?.date || monthUtils.currentDay();
          })(),
          payee: searchParams.get('payeeId') || searchParamPayee,
          schedule: searchParams.get('schedule') || undefined,
          account: (() => {
            const selectedAccount =
              (['card', 'refund'].includes(searchParams.get('type') ?? '')
                ? searchParamCard?.card_account_id
                : searchParamAccount ||
                  locationState?.accountId ||
                  lastTransaction?.account) ?? null;
            return ['income', 'transfer'].includes(
              searchParams.get('type') ?? '',
            ) &&
              creditCards.some(card => card.card_account_id === selectedAccount)
              ? null
              : selectedAccount;
          })(),
          category:
            searchParams.get('type') === 'transfer'
              ? null
              : searchParamCategory || locationState?.categoryId || null,
          amount: ['income', 'refund'].includes(searchParams.get('type') ?? '')
            ? amount
            : -amount,
          cleared: searchParams.get('cleared') === 'true',
          notes: searchParams.get('notes') || '',
        },
      ]);
    }
  }, [
    locationState?.accountId,
    locationState?.categoryId,
    lastTransaction,
    creditCards,
    searchParamCard,
    searchParamAccount,
    searchParamCategory,
    searchParamPayee,
    searchParams,
  ]);

  // Fields the user explicitly emptied while entering the new transaction,
  // tracked per transaction row so a clear on one split row doesn't affect
  // its siblings. Rules re-run on every field commit, and they may not
  // re-fill these (e.g. a cleared pre-assigned category must stay cleared).
  const clearedFields = useRef(new Map<TransactionEntity['id'], Set<string>>());

  const onUpdate = useCallback(
    async (
      serializedTransaction: TransactionEntity,
      updatedField: keyof TransactionEntity,
    ) => {
      const transaction = deserializeTransaction(
        serializedTransaction,
        null,
        dateFormat,
      );

      // Run the rules to auto-fill in any data. Right now we only do
      // this on new transactions because that's how desktop works.
      const newTransaction = { ...transaction };
      const changedFields = new Set<keyof TransactionEntity>([updatedField]);
      if (isTemporary(newTransaction)) {
        trackClearedField(clearedFields.current, newTransaction, updatedField);
        const clearedOnThisRow = getClearedFieldNames(
          clearedFields.current,
          newTransaction.id,
        );

        // Mobile keeps splits as a flat parent+children list. Group them
        // before rules-run so an already-applied split rule sees existing
        // children (same as desktop). Otherwise re-running the rule creates
        // new child ids and later parent edits (notes/account) fail (#9189).
        const transactionForRules = transactionForRulesFromList(
          transactionsRef.current,
          newTransaction,
        );

        const afterRules = await send('rules-run', {
          transaction: transactionForRules,
        });
        const diff = getChangedValues(transactionForRules, afterRules);

        if (diff) {
          Object.keys(diff).forEach(key => {
            const field = key as keyof TransactionEntity;
            // Apply rule changes to "empty" fields and append/prepend notes rules
            // (see shouldApplyRuleChange).
            // Or update all fields if the payee changes (assists location-based entry by
            // applying rules to prefill category, notes, etc. based on the selected payee)
            // — except fields the user explicitly cleared, which must stay empty.
            if (
              !clearedOnThisRow.includes(field) &&
              (updatedField === 'payee' ||
                shouldApplyRuleChange(
                  field,
                  Reflect.get(transactionForRules, field),
                  diff[field],
                ))
            ) {
              (newTransaction as Record<string, unknown>)[field] = diff[field];
              changedFields.add(field);
            }
          });

          const parentForPropagate: TransactionEntity = {
            ...transactionForRules,
            ...newTransaction,
          };
          const subtransactions = propagateRuleChangeToSubtransactions(
            parentForPropagate,
            diff.subtransactions,
            updatedField,
            clearedFields.current,
          );
          if (subtransactions) {
            newTransaction.subtransactions = subtransactions;
            changedFields.add('subtransactions');
          } else if (
            diff.subtransactions &&
            (updatedField === 'payee' ||
              shouldApplyRuleChange(
                'subtransactions',
                transactionForRules.subtransactions,
                diff.subtransactions,
              ))
          ) {
            // First time a split rule converts this row into a parent.
            newTransaction.subtransactions = diff.subtransactions;
            changedFields.add('subtransactions');
          }
        }
      }

      // Updates can be in flight at the same time (e.g. an amount blur
      // racing a nearby payee press), so merge only the changed fields onto
      // the latest state rather than replacing the whole transaction.
      setTransactions(prevTransactions => {
        const latestTransaction = prevTransactions.find(
          t => t.id === newTransaction.id,
        );
        if (!latestTransaction) {
          // The transaction was deleted while this update was in flight.
          return prevTransactions;
        }
        const merged = { ...latestTransaction };
        for (const field of changedFields) {
          (merged as Record<string, unknown>)[field] = newTransaction[field];
        }

        // When editing a split parent without a fresh subtransactions payload
        // from rules, re-attach the latest children so updateTransaction keeps
        // the existing split structure.
        if (
          !merged.subtransactions &&
          (merged.is_parent || latestTransaction.is_parent)
        ) {
          const children = prevTransactions.filter(
            t => t.is_child && t.parent_id === merged.id,
          );
          merged.subtransactions = children;
          merged.is_parent = true;

          const updated = updateTransaction(prevTransactions, merged).data;
          // updateTransaction → makeChild clears child.error; restore any that
          // were already on the flat list so split-error UI stays correct.
          const childErrors = new Map(
            children
              .filter(c => c.error != null)
              .map(c => [c.id, c.error!] as const),
          );
          if (childErrors.size === 0) {
            return updated;
          }
          return updated.map(t => {
            const error = childErrors.get(t.id);
            return error !== undefined ? { ...t, error } : t;
          });
        }

        return updateTransaction(prevTransactions, merged).data;
      });

      if (updatedField === 'payee') {
        setShouldShowSaveLocation(false);

        if (newTransaction.payee && isLocationGranted) {
          const payeeLocations = await locationService.getPayeeLocations(
            newTransaction.payee,
          );
          if (payeeLocations.length === 0) {
            setShouldShowSaveLocation(true);
          } else {
            const currentPosition = await locationService.getCurrentPosition();
            const hasNearby = payeeLocations.some(
              loc =>
                calculateDistance(currentPosition, {
                  latitude: loc.latitude,
                  longitude: loc.longitude,
                }) <= DEFAULT_MAX_DISTANCE_METERS,
            );
            if (!hasNearby) {
              setShouldShowSaveLocation(true);
            }
          }
        }
      }
    },
    [dateFormat, isLocationGranted],
  );

  const onSave = useCallback(
    async (newTransactions: TransactionEntity[]) => {
      if (isDeleted.current) {
        return true;
      }

      const changes = diffItems(fetchedTransactions || [], newTransactions);
      if (
        changes.added.length > 0 ||
        changes.updated.length > 0 ||
        changes.deleted.length
      ) {
        try {
          await send('transactions-batch-update', {
            added: changes.added,
            deleted: changes.deleted,
            updated: changes.updated,
            learnCategories: isLearnCategoriesEnabled,
          });
          showSuccess(
            changes.added.length > 0
              ? t('Transação criada com sucesso')
              : t('Transação atualizada com sucesso'),
          );
        } catch (error) {
          console.error('Unable to save transaction:', error);
          showError(t('Não foi possível salvar a transação'), {
            expected: t('o lançamento ser gravado.'),
            actual: t(
              'Nada foi gravado. A tela continua aberta para tentar de novo.',
            ),
            error,
          });
          return false;
        }

        // if (onTransactionsChange) {
        //   onTransactionsChange({
        //     ...changes,
        //     updated: changes.updated.concat(remoteUpdates),
        //   });
        // }
      }

      if (isAdding.current) {
        // The first one is always the "parent" and the only one we care
        // about
        dispatch(setLastTransaction({ transaction: newTransactions[0] }));
      }
      return true;
    },
    [
      dispatch,
      fetchedTransactions,
      isLearnCategoriesEnabled,
      showError,
      showSuccess,
      t,
    ],
  );

  const onDelete = useCallback(
    async (id: TransactionEntity['id']) => {
      const changes = deleteTransaction(transactions, id);

      if (isAdding.current) {
        // Adding a new transactions, this disables saving when the component unmounts
        isDeleted.current = true;
      } else {
        const _remoteUpdates = await send('transactions-batch-update', {
          deleted: changes.diff.deleted,
        });

        // if (onTransactionsChange) {
        //   onTransactionsChange({ ...changes, updated: remoteUpdates });
        // }
      }

      setTransactions(changes.data);
    },
    [transactions],
  );

  const onAddSplit = useCallback(
    (id: TransactionEntity['id']) => {
      const changes = addSplitTransaction(transactions, id);
      setTransactions(changes.data);
    },
    [transactions],
  );

  const onSplit = useCallback(
    (id: TransactionEntity['id']) => {
      const changes = splitTransaction(
        transactions,
        id,
        makeEmptySplitSubtransactions,
      );

      setTransactions(changes.data);
    },
    [transactions],
  );

  const onSaveLocation = useCallback(async () => {
    try {
      const [transaction] = transactions;
      if (transaction.payee) {
        await updatePayeeLocationMutation.mutateAsync(transaction.payee);
        setShouldShowSaveLocation(false);
      }
    } catch (error) {
      console.error('Failed to save location', { error });
      dispatch(
        addNotification({
          notification: {
            type: 'error',
            message: t('Failed to save location'),
          },
        }),
      );
    }
  }, [t, transactions, dispatch, updatePayeeLocationMutation]);

  const onSelectNearestPayee = useCallback(() => {
    const transaction = transactions[0];
    if (!nearestPayee || !transaction || transaction.payee) {
      return;
    }

    const updated = {
      ...serializeTransaction(transaction, dateFormat),
      payee: nearestPayee.id,
    };
    void onUpdate(updated, 'payee');
  }, [transactions, nearestPayee, onUpdate, dateFormat]);

  if (accounts.length === 0) {
    return (
      <Page
        header={
          <MobilePageHeader
            title={t('New Transaction')}
            leftContent={<MobileBackButton />}
          />
        }
        padding={0}
      >
        <View
          style={{
            flex: 1,
            alignItems: 'center',
            justifyContent: 'center',
            padding: 20,
            backgroundColor: theme.mobilePageBackground,
          }}
        >
          <Text
            style={{
              fontSize: 15,
              textAlign: 'center',
              marginBottom: 20,
              lineHeight: '1.5em',
            }}
          >
            <Trans>
              To add a transaction, you need to{' '}
              <strong>create an account first</strong>. You can add an account
              from the accounts page.
            </Trans>
          </Text>
          <Button
            variant="primary"
            onPress={() => {
              dispatch(
                pushModal({
                  modal: { name: 'add-account', options: {} },
                }),
              );
            }}
          >
            <Trans>Add account</Trans>
          </Button>
        </View>
      </Page>
    );
  }

  if (categories.length === 0) {
    return (
      <Page
        header={
          <MobilePageHeader
            title={t('New Transaction')}
            leftContent={<MobileBackButton />}
          />
        }
        padding={0}
      >
        <View
          style={{
            flex: 1,
            alignItems: 'center',
            justifyContent: 'center',
            padding: 20,
            backgroundColor: theme.mobilePageBackground,
          }}
        >
          <Text
            style={{
              fontSize: 15,
              textAlign: 'center',
              marginBottom: 20,
              lineHeight: '1.5em',
            }}
          >
            <Trans>
              To add a transaction, you need to{' '}
              <strong>create a category first</strong>. You can add categories
              from the budget page.
            </Trans>
          </Text>
          <Button
            variant="primary"
            onPress={() => {
              void navigate('/budget');
            }}
          >
            <Trans>Go to budget</Trans>
          </Button>
        </View>
      </Page>
    );
  }

  // This check ensures the component only renders after the transaction state
  // has been properly initialized. When creating a new transaction (transactionId === 'new'),
  // the transaction is created in a useEffect that runs after the component mounts.
  // Returning null here acts as a loading state until that initialization completes.
  if (transactions.length === 0) {
    return null;
  }

  const isTransfer =
    isAdding.current && searchParams.get('type') === 'transfer';
  const isCardPurchase =
    searchParams.get('type') === 'card' ||
    creditCards.some(card => card.card_account_id === transactions[0]?.account);

  return (
    <View
      style={{
        flex: 1,
        backgroundColor: theme.pageBackground,
      }}
    >
      <TransactionEditInner
        transactions={transactions}
        fetchedTransactions={fetchedTransactions}
        isAdding={isAdding.current}
        isIncome={
          (isAdding.current &&
            ['income', 'refund'].includes(searchParams.get('type') ?? '')) ||
          (!isAdding.current && !isCardPurchase && transactions[0].amount > 0)
        }
        isTransfer={isTransfer}
        isCardPurchase={isCardPurchase}
        creditCards={creditCards}
        categories={categories}
        accounts={accounts}
        payees={payees}
        dateFormat={dateFormat}
        onUpdate={onUpdate}
        onSave={onSave}
        onDelete={onDelete}
        onSplit={onSplit}
        onAddSplit={onAddSplit}
        shouldShowSaveLocation={shouldShowSaveLocation}
        onSaveLocation={onSaveLocation}
        onSelectNearestPayee={onSelectNearestPayee}
        nearestPayee={isLocationGranted ? nearestPayee : null}
        onRequestLocation={shouldPromptLocation ? requestPermission : undefined}
      />
    </View>
  );
}

export const TransactionEdit = () => {
  const { data: { list: categories } = { list: [] } } = useCategories();
  const { data: payees = [] } = usePayees();
  const lastTransaction = useSelector(
    state => state.transactions.lastTransaction,
  );
  const { data: accounts = [] } = useAccounts();
  const { data: creditCards = [] } = useCreditCards();
  const dateFormat = useDateFormat() || 'MM/dd/yyyy';

  return (
    <SingleActiveEditFormProvider formName="mobile-transaction">
      <TransactionEditUnconnected
        categories={categories}
        payees={payees}
        lastTransaction={lastTransaction}
        accounts={accounts}
        creditCards={creditCards}
        dateFormat={dateFormat}
      />
    </SingleActiveEditFormProvider>
  );
};
