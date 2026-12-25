import { useMemo, useState } from 'react';
import { Trans, useTranslation } from 'react-i18next';

import { Button } from '@myfinances/components/button';
import { Text } from '@myfinances/components/text';
import { theme } from '@myfinances/components/theme';
import { View } from '@myfinances/components/view';
import { send } from '@myfinances/core/platform/client/connection';
import * as monthUtils from '@myfinances/core/shared/months';
import { q } from '@myfinances/core/shared/query';
import type { TransactionEntity } from '@myfinances/core/types/models';

import { FinancialText } from '#components/FinancialText';
import { Checkbox } from '#components/forms';
import { MobileBackButton } from '#components/mobile/MobileBackButton';
import { mobileNavClearance } from '#components/mobile/MobileNavTabs';
import { getAccountGroups } from '#components/mobile/picker/accountGroups';
import { getCategoryPickerGroups } from '#components/mobile/picker/categoryGroups';
import { MobileSelect } from '#components/mobile/picker/MobileSelect';
import {
  getBatchChanges,
  getMovableTransactions,
  toTag,
} from '#components/mobile/transactions/batchEdit';
import type { BatchAction } from '#components/mobile/transactions/batchEdit';
import { stripInstallmentMetadata } from '#components/mobile/transactions/installments';
import { MobilePageHeader, Page } from '#components/Page';
import { PrivacyFilter } from '#components/PrivacyFilter';
import { useCreditCards } from '#credit-cards';
import { useAccounts } from '#hooks/useAccounts';
import { useCategories } from '#hooks/useCategories';
import { useDateFormat } from '#hooks/useDateFormat';
import { useFormat } from '#hooks/useFormat';
import { useLocale } from '#hooks/useLocale';
import { useNavigate } from '#hooks/useNavigate';
import { usePayees } from '#hooks/usePayees';
import { useQuery } from '#hooks/useQuery';
import { useQuickStatus } from '#hooks/useQuickStatus';
import { useTags } from '#hooks/useTags';
import { pushModal } from '#modals/modalsSlice';
import { useDispatch } from '#redux';
import { formatAccountAmount } from '#util/formatAccountAmount';

// Past this many rows the phone starts to stutter; "select all" still takes
// every match.
const ROW_LIMIT = 200;
const selectStyle = {
  minHeight: 38,
  // Lets two filters share a line.
  width: '100%',
  minWidth: 0,
  borderRadius: 10,
  border: `1px solid ${theme.formInputBorderSelected}`,
};
// Stands for the transactions that have no category yet.
const NO_CATEGORY = 'none';

export function MoveTransactionsPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const { showSuccess, showError } = useQuickStatus();
  const [month, setMonth] = useState(monthUtils.currentMonth());
  const [allMonths, setAllMonths] = useState(false);
  const [action, setAction] = useState<BatchAction>('account');
  const [sourceAccountId, setSourceAccountId] = useState('');
  const [sourceCategoryId, setSourceCategoryId] = useState('');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [value, setValue] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const { data: accounts = [] } = useAccounts();
  const { data: { grouped: categoryGroups } = { grouped: [] } } =
    useCategories();
  const { data: cards = [] } = useCreditCards();
  const { data: payees = [] } = usePayees();
  const { data: tags = [] } = useTags();
  // Transactions have no time of day.
  const dayFormat = useDateFormat();
  const format = useFormat();
  const locale = useLocale();

  const { data: liveTransactions } = useQuery<TransactionEntity>(() => {
    const all = q('transactions');
    const query = allMonths
      ? all
      : all.filter({
          $and: [
            { date: { $gte: monthUtils.firstDayOfMonth(month) } },
            { date: { $lte: monthUtils.lastDayOfMonth(month) } },
          ],
        });
    return query.select('*');
  }, [month, allMonths]);
  const transactions = [...(liveTransactions ?? [])];

  const destinations = useMemo(() => {
    const cardAccounts = new Set(
      cards
        .filter(card => !card.tombstone && card.card_account_id)
        .map(card => card.card_account_id as string),
    );
    return accounts.filter(
      account =>
        !account.closed &&
        (account.offbudget === 0 || cardAccounts.has(account.id)),
    );
  }, [accounts, cards]);

  // Off-budget accounts have no categories.
  const offBudgetIds = new Set(
    accounts.filter(account => account.offbudget).map(account => account.id),
  );
  // A positive entry on a card is a refund, which uses expense categories.
  const cardLedgers = new Set(cards.map(card => card.card_account_id));
  const isIncomeEntry = (transaction: TransactionEntity) =>
    transaction.amount > 0 && !cardLedgers.has(transaction.account);
  const targetGroup =
    action === 'category'
      ? categoryGroups.find(group =>
          group.categories?.some(category => category.id === value),
        )
      : undefined;
  const matches = getMovableTransactions(transactions, action)
    .filter(
      transaction =>
        !targetGroup || isIncomeEntry(transaction) === !!targetGroup.is_income,
    )
    .filter(
      transaction =>
        (!sourceAccountId || transaction.account === sourceAccountId) &&
        (!sourceCategoryId ||
          (sourceCategoryId === NO_CATEGORY
            ? !transaction.category
            : transaction.category === sourceCategoryId)) &&
        (action !== 'category' || !offBudgetIds.has(transaction.account)),
    )
    .sort((left, right) => right.date.localeCompare(left.date));
  // A filter change takes what it hides out of the selection.
  const selected = matches.filter(item => selectedIds.has(item.id));
  const isReady =
    selected.length > 0 &&
    (action === 'delete' ||
      (action === 'tag' ? toTag(value) !== '' : value !== ''));

  const toOptions = (groups: typeof categoryGroups) =>
    getCategoryPickerGroups(groups, { showHidden: true });
  const accountTitles = {
    accounts: t('Accounts'),
    cards: t('Credit cards'),
  };
  // Income goes only to income categories, and expenses to expense ones.
  const targetOptions = toOptions(
    categoryGroups.filter(group =>
      selected.every(item => isIncomeEntry(item) === !!group.is_income),
    ),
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

  const applyChanges = async () => {
    setIsSaving(true);
    try {
      await send(
        'transactions-batch-update',
        getBatchChanges(selected, action, value),
      );
      showSuccess(t('Transações atualizadas'));
      setSelectedIds(new Set());
    } catch (error) {
      console.error('Unable to change transactions:', error);
      showError(t('Não foi possível alterar as transações'), {
        expected: t('as transações selecionadas serem alteradas.'),
        error,
      });
    } finally {
      setIsSaving(false);
    }
  };

  const onApply = () => {
    if (action !== 'delete') {
      void applyChanges();
      return;
    }
    dispatch(
      pushModal({
        modal: {
          name: 'confirm-delete',
          options: {
            message: t('Excluir {{count}} transações selecionadas?', {
              count: selected.length,
            }),
            onConfirm: () => void applyChanges(),
          },
        },
      }),
    );
  };

  return (
    <Page
      header={
        <MobilePageHeader
          title={t('Mover transações')}
          leftContent={<MobileBackButton onPress={() => navigate(-1)} />}
        />
      }
      padding={0}
    >
      <View
        style={{
          // Grows with its content, so the page scrolls past the navigation.
          flexShrink: 0,
          gap: 8,
          padding: 12,
          paddingBottom: mobileNavClearance(12),
        }}
      >
        <MobileSelect
          label={t('Ação')}
          value={action}
          onChange={next => {
            setAction(next as BatchAction);
            setValue('');
          }}
          style={selectStyle}
          groups={[
            {
              options: [
                { value: 'account', label: t('Mudar de conta ou cartão') },
                { value: 'category', label: t('Mudar categoria') },
                { value: 'status', label: t('Marcar como efetivada ou não') },
                { value: 'tag', label: t('Adicionar tag') },
                { value: 'delete', label: t('Excluir') },
              ],
            },
          ]}
        />

        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 8,
            minHeight: 36,
          }}
        >
          <View
            style={{
              ...(allMonths && { display: 'none' }),
              flexDirection: 'row',
              alignItems: 'center',
              gap: 4,
            }}
          >
            <Button
              variant="bare"
              aria-label={t('Previous month')}
              onPress={() =>
                setMonth(current => monthUtils.subMonths(current, 1))
              }
              style={{ padding: '4px 10px' }}
            >
              ‹
            </Button>
            <Text style={{ fontWeight: 700, textTransform: 'capitalize' }}>
              {monthUtils.formatMonthYear(month, locale)}
            </Text>
            <Button
              variant="bare"
              aria-label={t('Next month')}
              onPress={() =>
                setMonth(current => monthUtils.addMonths(current, 1))
              }
              style={{ padding: '4px 10px' }}
            >
              ›
            </Button>
          </View>
          <label
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              marginLeft: 'auto',
            }}
          >
            <Checkbox
              checked={allMonths}
              onChange={() => setAllMonths(!allMonths)}
            />
            <Trans>Todos os meses</Trans>
          </label>
        </View>

        <View
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
            gap: 8,
          }}
        >
          <MobileSelect
            label={t('Da conta')}
            value={sourceAccountId}
            onChange={setSourceAccountId}
            style={selectStyle}
            groups={[
              { options: [{ value: '', label: t('De qualquer conta') }] },
              ...getAccountGroups(accounts, cards, accountTitles),
            ]}
          />

          <MobileSelect
            label={t('Da categoria')}
            value={sourceCategoryId}
            onChange={setSourceCategoryId}
            style={selectStyle}
            groups={[
              {
                options: [
                  { value: '', label: t('De qualquer categoria') },
                  { value: NO_CATEGORY, label: t('Sem categoria') },
                ],
              },
              ...toOptions(categoryGroups),
            ]}
          />
        </View>

        {action === 'account' && (
          <MobileSelect
            label={t('Destino')}
            placeholder={t('Selecionar destino')}
            value={value}
            onChange={setValue}
            style={selectStyle}
            groups={getAccountGroups(destinations, cards, accountTitles)}
          />
        )}
        {action === 'category' && (
          <MobileSelect
            label={t('Para a categoria')}
            placeholder={t('Para qual categoria')}
            value={value}
            onChange={setValue}
            style={selectStyle}
            groups={targetOptions}
          />
        )}
        {action === 'status' && (
          <MobileSelect
            label={t('Situação')}
            placeholder={t('Selecionar situação')}
            value={value}
            onChange={setValue}
            style={selectStyle}
            groups={[
              {
                options: [
                  { value: 'cleared', label: t('Cleared') },
                  { value: 'pending', label: t('Uncleared') },
                ],
              },
            ]}
          />
        )}
        {action === 'tag' && (
          <MobileSelect
            label={t('Tag')}
            placeholder={t('Selecionar tags')}
            value={value}
            onChange={setValue}
            style={selectStyle}
            groups={[
              {
                options: tags.map(item => ({
                  value: item.tag,
                  label: `#${item.tag}`,
                })),
              },
            ]}
          />
        )}

        {matches.length > 0 && (
          <Button
            onPress={() =>
              setSelectedIds(
                new Set(
                  selected.length === matches.length
                    ? []
                    : matches.map(item => item.id),
                ),
              )
            }
            style={{ minHeight: 40 }}
          >
            {selected.length === matches.length ? (
              <Trans>Limpar seleção</Trans>
            ) : (
              t('Selecionar todas ({{count}})', { count: matches.length })
            )}
          </Button>
        )}

        {matches.length === 0 ? (
          <Text style={{ color: theme.pageTextSubdued, textAlign: 'center' }}>
            <Trans>Nenhuma transação para alterar</Trans>
          </Text>
        ) : (
          matches.slice(0, ROW_LIMIT).map(transaction => {
            const isSelected = selectedIds.has(transaction.id);
            return (
              <Button
                key={transaction.id}
                variant="bare"
                onPress={() => toggleSelected(transaction.id)}
                style={{
                  width: '100%',
                  minHeight: 56,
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
                <View style={{ flex: 1, alignItems: 'flex-start', gap: 2 }}>
                  <Text style={{ fontWeight: 700 }}>
                    {stripInstallmentMetadata(transaction.notes ?? '')
                      .replace(/(^|\s)#\S+/g, '')
                      .trim() ||
                      payees.find(payee => payee.id === transaction.payee)
                        ?.name ||
                      t('Transaction')}
                  </Text>
                  <Text style={{ color: theme.pageTextSubdued, fontSize: 12 }}>
                    {monthUtils.format(transaction.date, dayFormat)} ·{' '}
                    {
                      accounts.find(
                        account => account.id === transaction.account,
                      )?.name
                    }
                  </Text>
                </View>
                <PrivacyFilter>
                  <FinancialText style={{ marginLeft: 8, fontWeight: 700 }}>
                    {formatAccountAmount(transaction.amount, format)}
                  </FinancialText>
                </PrivacyFilter>
              </Button>
            );
          })
        )}

        <Button
          variant="primary"
          isDisabled={isSaving || !isReady}
          onPress={onApply}
          style={{ minHeight: 48 }}
        >
          {action === 'delete'
            ? t('Excluir ({{count}})', { count: selected.length })
            : action === 'account'
              ? t('Mover {{count}}', { count: selected.length })
              : t('Aplicar em {{count}}', { count: selected.length })}
        </Button>
      </View>
    </Page>
  );
}
