// @ts-strict-ignore
import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { Form } from 'react-aria-components';
import { Trans, useTranslation } from 'react-i18next';

import { Button } from '@actual-app/components/button';
import { ColorPicker } from '@actual-app/components/color-picker';
import { FormError } from '@actual-app/components/form-error';
import { useResponsive } from '@actual-app/components/hooks/useResponsive';
import {
  SvgChart,
  SvgCheveronLeft,
  SvgCreditCard,
  SvgPiggyBank,
  SvgWallet,
} from '@actual-app/components/icons/v1';
import { InitialFocus } from '@actual-app/components/initial-focus';
import { InlineField } from '@actual-app/components/inline-field';
import { Input } from '@actual-app/components/input';
import { styles } from '@actual-app/components/styles';
import { Text } from '@actual-app/components/text';
import { theme } from '@actual-app/components/theme';
import { radius, spacing } from '@actual-app/components/tokens';
import { View } from '@actual-app/components/view';
import {
  amountToInteger,
  integerToAmount,
  toRelaxedNumber,
} from '@actual-app/core/shared/util';
import { css } from '@emotion/css';
import { useQueryClient } from '@tanstack/react-query';

import { accountGroupQueries } from '#account-groups';
import { useCreateAccountMutation, useUpdateAccountMutation } from '#accounts';
import {
  AccountGroupAutocomplete,
  NEW_ACCOUNT_GROUP_ID,
} from '#components/autocomplete/AccountGroupAutocomplete';
import {
  Modal,
  ModalButtons,
  ModalCloseButton,
  ModalHeader,
  ModalTitle,
} from '#components/common/Modal';
import { Checkbox } from '#components/forms';
import { CalculatorAmountInput } from '#components/mobile/transactions/CalculatorAmountInput';
import { CALCULATOR_KEYBOARD_HEIGHT } from '#components/mobile/transactions/CalculatorKeyboard';
import { validateAccountName } from '#components/util/accountValidation';
import { useAccountGroups } from '#hooks/useAccountGroups';
import { useAccounts } from '#hooks/useAccounts';
import { useFeatureFlag } from '#hooks/useFeatureFlag';
import { useNavigate } from '#hooks/useNavigate';
import { useQuickStatus } from '#hooks/useQuickStatus';
import { useSyncServerStatus } from '#hooks/useSyncServerStatus';
import { closeModal } from '#modals/modalsSlice';
import type { Modal as ModalType } from '#modals/modalsSlice';
import { saveSyncedPrefs } from '#prefs/prefsSlice';
import { useDispatch, useSelector } from '#redux';

const PENDING_GROUP_ID = 'pending-new-group';
const borderlessInputClassName = css({
  border: '0 !important',
  boxShadow: 'none !important',
  '&[data-focused]': {
    border: '0 !important',
    boxShadow: 'none !important',
  },
});

type CreateLocalAccountModalProps = NonNullable<
  Extract<ModalType, { name: 'add-local-account' }>['options']
>;

export function CreateLocalAccountModal({
  accountGroupId: initialAccountGroupId,
  offBudget: initialOffBudget = false,
  accountId,
}: CreateLocalAccountModalProps) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const savedAccountColor = useSelector(state =>
    accountId ? state.prefs.synced[`account-color-${accountId}`] : undefined,
  );
  const isUsingServer = useSyncServerStatus() !== 'no-server';
  const isAccountGroupsEnabled = useFeatureFlag('newSidebarUI');
  const { data: accounts = [] } = useAccounts();
  const { data: groups = [] } = useAccountGroups();
  const queryClient = useQueryClient();
  const [name, setName] = useState('');
  const [offbudget, setOffbudget] = useState(initialOffBudget);
  const [includeInTotal, setIncludeInTotal] = useState(true);
  const [balance, setBalance] = useState('0');
  const { isNarrowWidth } = useResponsive();
  const isCalculatorEnabled =
    useFeatureFlag('mobileCalculator') && isNarrowWidth;
  const [accountGroupId, setAccountGroupId] = useState(
    initialAccountGroupId ?? null,
  );
  const [newGroupName, setNewGroupName] = useState<string | null>(null);
  const [description, setDescription] = useState('');
  const [accountColor, setAccountColor] = useState('#8B5CF6');
  useEffect(() => {
    if (!accountId) return;
    const account = accounts.find(item => item.id === accountId);
    if (!account) return;
    setName(account.name);
    setDescription(account.name);
    setOffbudget(account.offbudget === 1);
    setIncludeInTotal(account.include_in_total !== 0);
    setAccountColor(savedAccountColor ?? '#8B5CF6');
  }, [accountId, accounts, savedAccountColor]);
  const groupOptions =
    newGroupName == null
      ? groups
      : [...groups, { id: PENDING_GROUP_ID, name: newGroupName }];

  const [nameError, setNameError] = useState(null);
  const [balanceError, setBalanceError] = useState(false);
  const [accountType, setAccountType] = useState('checking');
  const [includeInHome] = useState(true);
  const [showAccountTypes, setShowAccountTypes] = useState(false);

  const validateBalance = balance => !isNaN(parseFloat(balance));

  const validateAndSetName = (name: string) => {
    const nameError = validateAccountName(name, '', accounts);
    if (nameError) {
      setNameError(nameError);
    } else {
      setName(name);
      setNameError(null);
    }
  };

  const createAccount = useCreateAccountMutation();
  const updateAccount = useUpdateAccountMutation();
  const { showSuccess, showError } = useQuickStatus();

  async function saveAccountColor(id: string) {
    await dispatch(
      saveSyncedPrefs({ prefs: { [`account-color-${id}`]: accountColor } }),
    ).unwrap();
  }

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const accountName = description.trim() || name.trim();
    const nameError = validateAccountName(accountName, '', accounts);

    const balanceError = !validateBalance(balance);
    setBalanceError(balanceError);

    if (!nameError && !balanceError) {
      if (accountId) {
        updateAccount.mutate(
          {
            account: {
              id: accountId,
              name: accountName,
              include_in_total: includeInTotal ? 1 : 0,
              offbudget: offbudget ? 1 : 0,
            },
          },
          {
            onSuccess: async () => {
              try {
                await saveAccountColor(accountId);
                showSuccess(t('Conta atualizada com sucesso'));
              } catch {
                showError(t('Não foi possível salvar a cor da conta'));
              }
              dispatch(closeModal());
            },
            onError: () => {
              showError(t('Não foi possível atualizar a conta'));
            },
          },
        );
        return;
      }
      createAccount.mutate(
        {
          name: accountName,
          balance: includeInHome ? toRelaxedNumber(balance) : 0,
          offBudget:
            accountType === 'investments' || accountType === 'benefits'
              ? true
              : offbudget,
          includeInTotal,
          accountGroupId:
            isAccountGroupsEnabled && accountGroupId !== PENDING_GROUP_ID
              ? accountGroupId
              : null,
          newAccountGroupName:
            isAccountGroupsEnabled && accountGroupId === PENDING_GROUP_ID
              ? (newGroupName ?? undefined)
              : undefined,
        },
        {
          onSuccess: async id => {
            if (accountGroupId === PENDING_GROUP_ID) {
              void queryClient.invalidateQueries({
                queryKey: accountGroupQueries.lists(),
              });
            }
            try {
              await saveAccountColor(id);
              showSuccess(t('Conta criada com sucesso'));
            } catch {
              showError(t('Não foi possível salvar a cor da conta'));
            }
            dispatch(closeModal());
            void navigate('/accounts/' + id);
          },
          onError: () => {
            showError(t('Não foi possível criar a conta'));
          },
        },
      );
    }
  };

  if (isNarrowWidth) {
    const accountTypes = [
      { id: 'checking', label: t('Conta corrente'), Icon: SvgWallet },
      { id: 'card', label: t('Carteira'), Icon: SvgCreditCard },
      { id: 'savings', label: t('Poupança'), Icon: SvgPiggyBank },
      { id: 'investments', label: t('Investimentos'), Icon: SvgChart },
      { id: 'benefits', label: t('VR/VA'), Icon: SvgCreditCard },
    ];
    const selectedAccountType =
      accountTypes.find(type => type.id === accountType) ?? accountTypes[0];

    return (
      <Modal
        name="add-local-account"
        presentation="sheet"
        wrapperProps={{
          style: isCalculatorEnabled
            ? { paddingBottom: CALCULATOR_KEYBOARD_HEIGHT }
            : undefined,
        }}
      >
        {({ state }) => (
          <Form data-account-form onSubmit={onSubmit}>
            <View
              style={{
                height: 50,
                flexDirection: 'row',
                alignItems: 'center',
                paddingInline: spacing.sm,
                borderBottom: `1px solid ${theme.tableBorder}`,
                backgroundColor: theme.mobileHeaderBackground,
              }}
            >
              <Button
                variant="bare"
                aria-label={t('Back')}
                onPress={() => state.close()}
                style={{ width: 44, height: 44, color: theme.accentContrast }}
              >
                <SvgCheveronLeft width={24} height={24} />
              </Button>
              <Text
                style={{
                  flex: 1,
                  textAlign: 'center',
                  marginRight: 44,
                  fontSize: 18,
                  fontWeight: 700,
                  color: theme.accentContrast,
                }}
              >
                <Trans>Nova Conta</Trans>
              </Text>
            </View>

            <View style={{ padding: spacing.lg, gap: spacing.md }}>
              <View>
                <Text
                  style={{
                    color: theme.pageTextSubdued,
                    marginBottom: spacing.xs,
                  }}
                >
                  <Trans>Saldo atual da conta</Trans>
                </Text>
                <View
                  style={{
                    flexDirection: 'row',
                    alignItems: 'baseline',
                    gap: spacing.sm,
                    minHeight: 62,
                    borderWidth: 1,
                    borderColor: theme.formLabelBackground,
                    borderRadius: radius.sm,
                    paddingInline: spacing.md,
                  }}
                >
                  <Text style={{ fontSize: 30, fontWeight: 700 }}>R$</Text>
                  <Input
                    name="balance"
                    aria-label={t('Saldo atual da conta')}
                    inputMode="decimal"
                    value={balance}
                    className={borderlessInputClassName}
                    onChangeValue={setBalance}
                    onUpdate={value => {
                      const nextBalance = value.trim();
                      setBalance(nextBalance);
                      if (validateBalance(nextBalance) && balanceError) {
                        setBalanceError(false);
                      }
                    }}
                    style={{
                      flex: 1,
                      fontSize: 30,
                      fontWeight: 700,
                      borderWidth: 0,
                      backgroundColor: 'transparent',
                      padding: 0,
                    }}
                  />
                </View>
              </View>

              <View>
                <Text
                  style={{
                    color: theme.pageTextSubdued,
                    marginBottom: spacing.xs,
                  }}
                >
                  <Trans>Descrição</Trans>
                </Text>
                <View
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    minHeight: 62,
                    borderWidth: 2,
                    borderColor: theme.formInputBorderSelected,
                    borderRadius: radius.sm,
                    paddingInline: spacing.md,
                  }}
                >
                  <Input
                    name="description"
                    aria-label={t('Descrição')}
                    value={description}
                    className={borderlessInputClassName}
                    onChangeValue={setDescription}
                    placeholder={t('Descrição')}
                    style={{
                      flex: 1,
                      borderWidth: 0,
                      backgroundColor: 'transparent',
                    }}
                  />
                </View>
              </View>

              <View>
                <Text
                  style={{
                    color: theme.pageTextSubdued,
                    marginBottom: spacing.xs,
                  }}
                >
                  <Trans>Tipo da conta</Trans>
                </Text>
                <Button
                  variant="bare"
                  onPress={() => setShowAccountTypes(true)}
                  style={{
                    minHeight: 62,
                    justifyContent: 'flex-start',
                    gap: spacing.md,
                    paddingInline: spacing.md,
                    borderWidth: 2,
                    borderColor: theme.formInputBorderSelected,
                    borderRadius: radius.sm,
                  }}
                >
                  <Text style={{ flex: 1, textAlign: 'left' }}>
                    {selectedAccountType.label}
                  </Text>
                  <Text style={{ color: theme.pageTextSubdued }}>›</Text>
                </Button>
              </View>

              <View>
                <Text
                  style={{
                    color: theme.pageTextSubdued,
                    marginBottom: spacing.xs,
                  }}
                >
                  <Trans>Cor da conta</Trans>
                </Text>
                <View
                  style={{
                    borderWidth: 2,
                    borderColor: theme.formInputBorderSelected,
                    borderRadius: radius.sm,
                    minHeight: 62,
                    justifyContent: 'center',
                    paddingInline: spacing.md,
                  }}
                >
                  <ColorPicker
                    colorLabel={t('Código hexadecimal da cor')}
                    value={accountColor}
                    onChange={nextColor =>
                      setAccountColor(nextColor.toString('hex'))
                    }
                  >
                    <Button
                      variant="bare"
                      style={{
                        gap: spacing.sm,
                        width: '100%',
                        justifyContent: 'flex-start',
                        padding: 0,
                      }}
                    >
                      <View
                        style={{
                          width: 32,
                          height: 32,
                          borderRadius: radius.pill,
                          backgroundColor: accountColor,
                        }}
                      />
                      <Trans>Choose color</Trans>
                    </Button>
                  </ColorPicker>
                </View>
              </View>

              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  minHeight: 62,
                  gap: spacing.md,
                }}
              >
                <Text style={{ flex: 1 }}>
                  <Trans>Aparecer no total</Trans>
                </Text>
                <Checkbox
                  id="include-in-total"
                  checked={includeInTotal}
                  onChange={() => setIncludeInTotal(!includeInTotal)}
                />
              </View>
            </View>

            {showAccountTypes && (
              <View
                role="dialog"
                aria-label={t('Tipo de conta')}
                style={{
                  position: 'absolute',
                  left: 0,
                  right: 0,
                  bottom: 0,
                  zIndex: 10,
                  padding: spacing.lg,
                  paddingBottom: `calc(${spacing.lg}px + env(safe-area-inset-bottom))`,
                  borderTopLeftRadius: radius.sheet,
                  borderTopRightRadius: radius.sheet,
                  backgroundColor: theme.modalBackground,
                  ...styles.shadowLarge,
                }}
              >
                <Text
                  style={{
                    fontSize: 20,
                    fontWeight: 700,
                    marginBottom: spacing.sm,
                  }}
                >
                  <Trans>Tipo de conta</Trans>
                </Text>
                {accountTypes.map(({ id, label, Icon }) => (
                  <Button
                    key={id}
                    variant="bare"
                    onPress={() => {
                      setAccountType(id);
                      setShowAccountTypes(false);
                    }}
                    style={{
                      minHeight: 64,
                      justifyContent: 'flex-start',
                      gap: spacing.md,
                    }}
                  >
                    <View
                      style={{
                        width: 44,
                        height: 44,
                        borderRadius: radius.pill,
                        alignItems: 'center',
                        justifyContent: 'center',
                        backgroundColor: theme.mobileHighlightBackground,
                      }}
                    >
                      <Icon width={22} height={22} />
                    </View>
                    <Text
                      style={{ flex: 1, textAlign: 'left', fontWeight: 600 }}
                    >
                      {label}
                    </Text>
                    {accountType === id && (
                      <View
                        style={{
                          width: 28,
                          height: 28,
                          borderRadius: radius.pill,
                          alignItems: 'center',
                          justifyContent: 'center',
                          backgroundColor: theme.mobileBadgeBackground,
                        }}
                      >
                        <Text
                          style={{
                            color: theme.mobileContentText,
                            fontWeight: 800,
                          }}
                        >
                          ✓
                        </Text>
                      </View>
                    )}
                  </Button>
                ))}
              </View>
            )}

            <View
              style={{
                alignItems: 'center',
                paddingBottom: `calc(${spacing.lg}px + env(safe-area-inset-bottom))`,
              }}
            >
              <Button
                type="submit"
                variant="primary"
                aria-label={t('Create account')}
                style={{
                  width: 72,
                  height: 72,
                  borderRadius: radius.pill,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Text
                  style={{
                    color: theme.mobileContentText,
                    fontSize: 34,
                    fontWeight: 700,
                  }}
                >
                  ✓
                </Text>
              </Button>
            </View>
          </Form>
        )}
      </Modal>
    );
  }

  return (
    <Modal
      name="add-local-account"
      wrapperProps={{
        // Keeps the whole form, down to its buttons, above the open keypad
        style: isCalculatorEnabled
          ? { paddingBottom: CALCULATOR_KEYBOARD_HEIGHT }
          : undefined,
      }}
    >
      {({ state }) => (
        <>
          <ModalHeader
            title={
              <ModalTitle
                title={
                  isUsingServer ? t('Create Local Account') : t('Add account')
                }
                shrinkOnOverflow
              />
            }
            rightContent={<ModalCloseButton onPress={() => state.close()} />}
          />
          <View>
            {!isUsingServer && (
              <Text
                style={{
                  color: theme.pageTextSubdued,
                  lineHeight: 1.5,
                  marginBottom: 15,
                }}
              >
                <Trans>
                  Once the account is created, you can also import QIF/OFX/QFX
                  files into it.
                </Trans>
              </Text>
            )}
            <Form onSubmit={onSubmit}>
              <InlineField label={t('Name')} width="100%">
                <InitialFocus>
                  <Input
                    name="name"
                    value={name}
                    placeholder={t('e.g. Bank, Savings, Credit Card, Cash')}
                    onChangeValue={setName}
                    onUpdate={value => {
                      const name = value.trim();
                      validateAndSetName(name);
                    }}
                    style={{ flex: 1 }}
                  />
                </InitialFocus>
              </InlineField>
              {nameError && (
                <FormError style={{ marginLeft: 75, color: theme.warningText }}>
                  {nameError}
                </FormError>
              )}

              <View
                style={{
                  width: '100%',
                  flexDirection: 'row',
                  justifyContent: 'flex-end',
                }}
              >
                <View style={{ flexDirection: 'column' }}>
                  <View
                    style={{
                      flexDirection: 'row',
                      justifyContent: 'flex-end',
                    }}
                  >
                    <Checkbox
                      id="include-in-total"
                      name="include-in-total"
                      checked={includeInTotal}
                      onChange={() => setIncludeInTotal(!includeInTotal)}
                    />
                    <label
                      htmlFor="include-in-total"
                      style={{
                        userSelect: 'none',
                        verticalAlign: 'center',
                      }}
                    >
                      <Trans>Aparecer no total</Trans>
                    </label>
                  </View>
                  <div
                    style={{
                      textAlign: 'right',
                      fontSize: '0.7em',
                      color: theme.pageTextLight,
                      marginTop: 3,
                    }}
                  >
                    <Text style={{ display: 'block' }}>
                      <Trans>
                        Define se esta conta entra no saldo total da tela
                        inicial.
                      </Trans>
                    </Text>
                  </div>
                </View>
              </View>

              {isAccountGroupsEnabled && (
                <InlineField label={t('Group')} width="100%">
                  <View style={{ flex: 1 }}>
                    <AccountGroupAutocomplete
                      groups={groupOptions}
                      value={accountGroupId}
                      inputProps={{
                        'aria-label': t('Account group'),
                        placeholder: t('None'),
                      }}
                      onSelect={(groupId, rawValue) => {
                        if (
                          groupId === NEW_ACCOUNT_GROUP_ID &&
                          rawValue.trim() !== ''
                        ) {
                          setNewGroupName(rawValue.trim());
                          setAccountGroupId(PENDING_GROUP_ID);
                          return;
                        }
                        if (groupId === PENDING_GROUP_ID) {
                          return;
                        }
                        setNewGroupName(null);
                        setAccountGroupId(
                          groupId && groupId !== NEW_ACCOUNT_GROUP_ID
                            ? groupId
                            : null,
                        );
                      }}
                    />
                  </View>
                </InlineField>
              )}

              <InlineField label={t('Balance')} width="100%">
                {isCalculatorEnabled ? (
                  <CalculatorAmountInput
                    variant="signed"
                    value={toRelaxedNumber(balance)}
                    // Whole cents with two decimals read the same in every
                    // number format
                    onChange={amount =>
                      setBalance(
                        integerToAmount(amountToInteger(amount)).toFixed(2),
                      )
                    }
                    style={{ flex: 1 }}
                  />
                ) : (
                  <Input
                    name="balance"
                    inputMode="decimal"
                    value={balance}
                    onChangeValue={setBalance}
                    onUpdate={value => {
                      const balance = value.trim();
                      setBalance(balance);
                      if (validateBalance(balance) && balanceError) {
                        setBalanceError(false);
                      }
                    }}
                    style={{ flex: 1 }}
                  />
                )}
              </InlineField>
              {balanceError && (
                <FormError style={{ marginLeft: 75 }}>
                  <Trans>Balance must be a number</Trans>
                </FormError>
              )}

              <ModalButtons>
                <Button onPress={() => state.close()}>
                  {isUsingServer ? <Trans>Back</Trans> : <Trans>Cancel</Trans>}
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  style={{ marginLeft: 10 }}
                >
                  <Trans>Create</Trans>
                </Button>
              </ModalButtons>
            </Form>
          </View>
        </>
      )}
    </Modal>
  );
}
