import { useState } from 'react';
import type { ReactNode } from 'react';
import { Trans, useTranslation } from 'react-i18next';

import { Button } from '@myfinances/components/button';
import { Input } from '@myfinances/components/input';
import { styles } from '@myfinances/components/styles';
import { Text } from '@myfinances/components/text';
import { theme } from '@myfinances/components/theme';
import { View } from '@myfinances/components/view';
import { send, sendCatch } from '@myfinances/core/platform/client/connection';
import * as monthUtils from '@myfinances/core/shared/months';
import { getScheduledAmount } from '@myfinances/core/shared/schedules';
import { integerToCurrencyWithDecimal } from '@myfinances/core/shared/util';
import type {
  RuleConditionEntity,
  ScheduleEntity,
} from '@myfinances/core/types/models';

import { FieldLabel, mobileFieldStyle } from '#components/mobile/MobileForms';
import { mobileNavClearance } from '#components/mobile/MobileNavTabs';
import { getAccountGroups } from '#components/mobile/picker/accountGroups';
import { getCategoryPickerGroups } from '#components/mobile/picker/categoryGroups';
import { DateField } from '#components/mobile/picker/DateField';
import { MobileSelect } from '#components/mobile/picker/MobileSelect';
import { useCreditCards } from '#credit-cards';
import { useAccounts } from '#hooks/useAccounts';
import { useCategories } from '#hooks/useCategories';
import { useFormat } from '#hooks/useFormat';
import { useMoneyInput } from '#hooks/useMoneyInput';
import { useNavigate } from '#hooks/useNavigate';
import { usePayees } from '#hooks/usePayees';
import { useUndo } from '#hooks/useUndo';
import { pushModal } from '#modals/modalsSlice';
import { useDispatch } from '#redux';
import { formatFailure } from '#util/errorNotification';
import { buildFixedDateConfig } from '#util/fixedEntries';
import type { FixedEntryFrequency, FixedEntryType } from '#util/fixedEntries';

import { useConfirmFixedEntry } from './useConfirmFixedEntry';

export function FixedEntryForm({
  schedule,
  initialType,
  initialAccountId,
}: {
  schedule?: ScheduleEntity;
  initialType: FixedEntryType;
  initialAccountId: string;
}) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const format = useFormat();
  const { showUndoNotification } = useUndo();
  const { confirm, isConfirming } = useConfirmFixedEntry();
  const { data: accounts = [] } = useAccounts();
  const { data: payees = [] } = usePayees();
  const { data: cards = [] } = useCreditCards();
  const { data: { grouped: categoryGroups } = { grouped: [] } } =
    useCategories();

  const previousDate =
    typeof schedule?._date === 'object' ? schedule._date : undefined;
  const previousPayee = payees.find(item => item.id === schedule?._payee);
  const previousCategory = schedule?._actions?.find(
    action => action.op === 'set' && action.field === 'category',
  );

  const [type, setType] = useState(initialType);
  const [name, setName] = useState(schedule?.name ?? '');
  const [amount, setAmount] = useState(
    schedule
      ? integerToCurrencyWithDecimal(
          Math.abs(getScheduledAmount(schedule._amount)),
        )
      : '',
  );
  const amountInput = useMoneyInput(amount, setAmount);
  const [accountId, setAccountId] = useState(
    schedule?._account ?? initialAccountId,
  );
  const [destinationId, setDestinationId] = useState(
    previousPayee?.transfer_acct ?? '',
  );
  const [categoryId, setCategoryId] = useState(
    typeof previousCategory?.value === 'string' ? previousCategory.value : '',
  );
  const [frequency, setFrequency] = useState<FixedEntryFrequency>(
    previousDate?.frequency === 'weekly' || previousDate?.frequency === 'yearly'
      ? previousDate.frequency
      : 'monthly',
  );
  const [date, setDate] = useState(
    schedule?.next_date ?? monthUtils.currentDay(),
  );
  const [error, setError] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const openAccounts = accounts.filter(
    account => !account.closed || account.id === accountId,
  );

  const groups = categoryGroups
    .filter(group => Boolean(group.is_income) === (type === 'income'))
    .map(group => ({
      ...group,
      categories: (group.categories ?? []).filter(
        category => !category.hidden || category.id === categoryId,
      ),
    }))
    .filter(group => group.categories.length > 0);

  function goToList() {
    void navigate(`/fixed?tab=${type}`, { replace: true });
  }

  async function getPayeeId(description: string) {
    if (type === 'transfer') {
      return payees.find(payee => payee.transfer_acct === destinationId)?.id;
    }
    const existing = payees.find(
      payee =>
        !payee.transfer_acct &&
        payee.name.toLowerCase() === description.toLowerCase(),
    );
    return existing?.id ?? (await send('payee-create', { name: description }));
  }

  async function save() {
    const description =
      name.trim() ||
      (type === 'transfer'
        ? t('Transferência fixa')
        : (groups
            .flatMap(group => group.categories)
            .find(category => category.id === categoryId)?.name ?? ''));
    const value = Math.abs(format.fromEdit(amount) ?? 0);

    const isOffBudget = accounts.some(
      account => account.id === accountId && account.offbudget,
    );
    if (type !== 'transfer' && !categoryId && !isOffBudget) {
      return setError(t('Escolha uma categoria'));
    }
    if (!description) {
      return setError(t('Informe a descrição'));
    }
    if (!value) {
      return setError(t('Informe um valor maior que zero'));
    }
    if (!accountId) {
      return setError(t('Escolha a conta'));
    }
    if (
      type === 'transfer' &&
      (!destinationId || destinationId === accountId)
    ) {
      return setError(t('Escolha uma conta de destino diferente da origem'));
    }
    if (!date) {
      return setError(t('Informe a data'));
    }

    const payeeId = await getPayeeId(description);
    if (!payeeId) {
      return setError(t('Escolha uma conta de destino diferente da origem'));
    }

    const conditions: RuleConditionEntity[] = [
      { op: 'is', field: 'payee', value: payeeId },
      { op: 'is', field: 'account', value: accountId },
      {
        op: 'isapprox',
        field: 'date',
        value: buildFixedDateConfig({
          start: date,
          frequency,
          previous: previousDate,
          previousNextDate: schedule?.next_date,
        }),
      },
      {
        op: 'isapprox',
        field: 'amount',
        value: type === 'income' ? value : -value,
      },
    ];
    const params = {
      conditions,
      category: type === 'transfer' ? null : categoryId || null,
    };
    const result = schedule
      ? await sendCatch('schedule/update', {
          ...params,
          schedule: {
            id: schedule.id,
            name: description,
            posts_transaction: false,
          },
        })
      : await sendCatch('schedule/create', {
          ...params,
          schedule: { name: description, posts_transaction: false },
        });

    if (result.error) {
      return setError(getSaveFailure(result.error));
    }

    showUndoNotification({
      message: t('Lançamento fixo salvo'),
      timeout: 3000,
    });
    goToList();
  }

  function getSaveFailure(cause: unknown) {
    return `${t('Não foi possível salvar o lançamento')}\n${formatFailure({
      expected: t('o lançamento fixo ser gravado.'),
      error: cause,
    })}`;
  }

  async function onSave() {
    setError('');
    setIsSaving(true);
    try {
      await save();
    } catch (cause) {
      console.error('Unable to save fixed entry:', cause);
      setError(getSaveFailure(cause));
    } finally {
      setIsSaving(false);
    }
  }

  async function onSkip(id: string) {
    await send('schedule/skip-next-date', { id });
    showUndoNotification({ message: t('Próxima ocorrência pulada') });
    goToList();
  }

  function onDelete(id: string) {
    dispatch(
      pushModal({
        modal: {
          name: 'confirm-delete',
          options: {
            message: t('Excluir este lançamento fixo?'),
            onConfirm: () => {
              void send('schedule/delete', { id }).then(() => {
                showUndoNotification({
                  message: t('Lançamento fixo excluído'),
                });
                goToList();
              });
            },
          },
        },
      }),
    );
  }

  return (
    <View style={{ gap: 12, padding: 12, paddingBottom: mobileNavClearance() }}>
      {!schedule && (
        <Field label={t('Tipo')}>
          <MobileSelect
            label={t('Tipo')}
            value={type}
            onChange={next => {
              setType(
                next === 'income' || next === 'transfer' ? next : 'expense',
              );
              setCategoryId('');
            }}
            groups={[
              {
                options: [
                  { value: 'expense', label: t('Despesa') },
                  { value: 'income', label: t('Receita') },
                  { value: 'transfer', label: t('Transferência') },
                ],
              },
            ]}
          />
        </Field>
      )}

      <Field label={t('Descrição')}>
        <Input
          aria-label={t('Descrição')}
          placeholder={
            type === 'transfer' ? t('Transferência fixa') : undefined
          }
          value={name}
          onChange={event => setName(event.currentTarget.value)}
          style={mobileFieldStyle}
        />
      </Field>

      <Field label={t('Valor')}>
        <Input
          aria-label={t('Valor')}
          {...amountInput}
          style={mobileFieldStyle}
        />
      </Field>

      <Field
        label={
          type === 'transfer' ? t('Conta de origem') : t('Conta ou cartão')
        }
      >
        <MobileSelect
          label={
            type === 'transfer' ? t('Conta de origem') : t('Conta ou cartão')
          }
          placeholder={t('Select an account')}
          value={accountId}
          onChange={setAccountId}
          groups={getAccountGroups(openAccounts, cards, {
            accounts: t('Accounts'),
            cards: t('Credit cards'),
          })}
        />
      </Field>

      {type === 'transfer' ? (
        <Field label={t('Conta de destino')}>
          <MobileSelect
            label={t('Conta de destino')}
            placeholder={t('Select an account')}
            value={destinationId}
            onChange={setDestinationId}
            groups={getAccountGroups(
              accounts.filter(
                account =>
                  account.id !== accountId &&
                  (!account.closed || account.id === destinationId),
              ),
              cards,
              { accounts: t('Accounts'), cards: t('Credit cards') },
            )}
          />
        </Field>
      ) : (
        <Field label={t('Categoria')}>
          <MobileSelect
            label={t('Categoria')}
            placeholder={t('Escolha uma categoria')}
            value={categoryId}
            onChange={setCategoryId}
            groups={getCategoryPickerGroups(groups, { showHidden: true })}
          />
        </Field>
      )}

      <Field label={t('Repetição')}>
        <MobileSelect
          label={t('Repetição')}
          value={frequency}
          onChange={next => {
            setFrequency(
              next === 'weekly' || next === 'yearly' ? next : 'monthly',
            );
          }}
          groups={[
            {
              options: [
                { value: 'weekly', label: t('Semanal') },
                { value: 'monthly', label: t('Mensal') },
                { value: 'yearly', label: t('Anual') },
              ],
            },
          ]}
        />
      </Field>

      <Field label={t('Próximo vencimento')}>
        <DateField
          label={t('Próximo vencimento')}
          value={date}
          onChange={setDate}
        />
      </Field>

      <Text style={{ color: theme.pageTextSubdued, fontSize: 12 }}>
        <Trans>
          Nada é lançado automaticamente. O valor só entra no saldo e no limite
          do cartão quando você efetivar.
        </Trans>
      </Text>

      {error && (
        <Text role="alert" style={{ color: theme.errorText }}>
          {error}
        </Text>
      )}

      <Button
        variant="primary"
        isDisabled={isSaving}
        onPress={() => void onSave()}
        style={{ minHeight: styles.mobileMinHeight }}
      >
        <Trans>Save</Trans>
      </Button>

      {schedule && (
        <>
          <Button
            variant="normal"
            isDisabled={isConfirming}
            onPress={() => void confirm(schedule).then(goToList)}
            style={{ minHeight: styles.mobileMinHeight }}
          >
            <Trans>Efetivar</Trans>
          </Button>
          <Button
            variant="normal"
            onPress={() => void onSkip(schedule.id)}
            style={{ minHeight: styles.mobileMinHeight }}
          >
            <Trans>Pular próxima</Trans>
          </Button>
          <Button
            variant="bare"
            onPress={() => onDelete(schedule.id)}
            style={{
              color: theme.errorText,
              minHeight: styles.mobileMinHeight,
            }}
          >
            <Trans>Delete</Trans>
          </Button>
        </>
      )}
    </View>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View style={{ flexShrink: 0 }}>
      <FieldLabel title={label} flush style={{ padding: 0 }} />
      {children}
    </View>
  );
}
