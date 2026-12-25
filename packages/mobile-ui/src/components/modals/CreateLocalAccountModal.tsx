// @ts-strict-ignore
import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { Form } from 'react-aria-components';
import { Trans, useTranslation } from 'react-i18next';

import { css } from '@emotion/css';
import { Button } from '@myfinances/components/button';
import { ColorPicker } from '@myfinances/components/color-picker';
import { FormError } from '@myfinances/components/form-error';
import { useResponsive } from '@myfinances/components/hooks/useResponsive';
import {
  SvgChart,
  SvgCheveronLeft,
  SvgCreditCard,
  SvgPiggyBank,
  SvgWallet,
} from '@myfinances/components/icons/v1';
import { InitialFocus } from '@myfinances/components/initial-focus';
import { InlineField } from '@myfinances/components/inline-field';
import { Input } from '@myfinances/components/input';
import { styles } from '@myfinances/components/styles';
import { Text } from '@myfinances/components/text';
import { theme } from '@myfinances/components/theme';
import { radius, spacing } from '@myfinances/components/tokens';
import { View } from '@myfinances/components/view';
import { toRelaxedNumber } from '@myfinances/core/shared/util';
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
import { InstitutionLogo } from '#components/mobile/accounts/InstitutionLogo';
import { InstitutionPicker } from '#components/mobile/accounts/InstitutionPicker';
import { FieldLabel, mobileFieldStyle } from '#components/mobile/MobileForms';
import { validateAccountName } from '#components/util/accountValidation';
import { useAccountGroups } from '#hooks/useAccountGroups';
import { useAccounts } from '#hooks/useAccounts';
import { useFeatureFlag } from '#hooks/useFeatureFlag';
import { useMoneyInput } from '#hooks/useMoneyInput';
import { useNavigate } from '#hooks/useNavigate';
import { useQuickStatus } from '#hooks/useQuickStatus';
import { useSyncServerStatus } from '#hooks/useSyncServerStatus';
import { closeModal } from '#modals/modalsSlice';
import type { Modal as ModalType } from '#modals/modalsSlice';
import { saveSyncedPrefs } from '#prefs/prefsSlice';
import { useDispatch, useSelector } from '#redux';
import { getDefaultAccountColor } from '#util/accountColor';
import { isShownOnHome } from '#util/accountHome';
import { INSTITUTIONS, OTHER_INSTITUTION_ID } from '#util/institutions';

// Kept out of the budget: their movements aren't everyday income or expense.
const OFF_BUDGET_TYPES = ['investments', 'benefits'];
const PENDING_GROUP_ID = 'pending-new-group';
const borderlessInputClassName = css({
  border: '0 !important',
  boxShadow: 'none !important',
  '&[data-focused]': {
    border: '0 !important',
    boxShadow: 'none !important',
  },
});

const checkRowStyle = {
  display: 'flex',
  alignItems: 'center',
  minHeight: 52,
  gap: spacing.md,
};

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
  const savedInstitution = useSelector(state =>
    accountId
      ? state.prefs.synced[`account-institution-${accountId}`]
      : undefined,
  );
  const savedHome = useSelector(state =>
    accountId ? state.prefs.synced[`account-home-${accountId}`] : undefined,
  );
  const savedType = useSelector(state =>
    accountId ? state.prefs.synced[`account-type-${accountId}`] : undefined,
  );
  const isUsingServer = useSyncServerStatus() !== 'no-server';
  const isAccountGroupsEnabled = useFeatureFlag('newSidebarUI');
  const { data: accounts = [] } = useAccounts();
  const { data: groups = [] } = useAccountGroups();
  const queryClient = useQueryClient();
  const [name, setName] = useState('');
  const [offbudget, setOffbudget] = useState(initialOffBudget);
  const [includeInTotal, setIncludeInTotal] = useState(true);
  const [showOnHome, setShowOnHome] = useState(true);
  const [balance, setBalance] = useState('');
  const { isNarrowWidth } = useResponsive();
  const balanceInput = useMoneyInput(balance, setBalance);
  const [accountGroupId, setAccountGroupId] = useState(
    initialAccountGroupId ?? null,
  );
  const [newGroupName, setNewGroupName] = useState<string | null>(null);
  const [description, setDescription] = useState('');
  const [accountColor, setAccountColor] = useState('#8B5CF6');
  const [accountType, setAccountType] = useState('checking');
  const [institution, setInstitution] = useState('');
  const [showInstitutions, setShowInstitutions] = useState(false);
  useEffect(() => {
    if (!accountId) return;
    const account = accounts.find(item => item.id === accountId);
    if (!account) return;
    setName(account.name);
    setDescription(account.name);
    setOffbudget(account.offbudget === 1);
    setAccountType(
      savedType ?? (account.offbudget === 1 ? 'investments' : 'checking'),
    );
    setIncludeInTotal(account.include_in_total !== 0);
    setAccountColor(savedAccountColor ?? getDefaultAccountColor(account.name));
    setInstitution(savedInstitution ?? '');
    setShowOnHome(isShownOnHome(account, savedHome));
  }, [
    accountId,
    accounts,
    savedAccountColor,
    savedInstitution,
    savedHome,
    savedType,
  ]);
  const groupOptions =
    newGroupName == null
      ? groups
      : [...groups, { id: PENDING_GROUP_ID, name: newGroupName }];

  const [nameError, setNameError] = useState(null);
  const [balanceError, setBalanceError] = useState(false);
  const [showAccountTypes, setShowAccountTypes] = useState(false);

  // An empty field is a zero balance.
  const validateBalance = balance => !balance || balance !== '-';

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

  async function saveAccountLook(id: string) {
    await dispatch(
      saveSyncedPrefs({
        prefs: {
          [`account-color-${id}`]: accountColor,
          [`account-institution-${id}`]: institution,
          [`account-home-${id}`]: String(showOnHome),
          [`account-type-${id}`]: accountType,
        },
      }),
    ).unwrap();
  }

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const accountName = description.trim() || name.trim();
    // An account being edited may keep its own name.
    const nameError = validateAccountName(
      accountName,
      accountId ?? '',
      accounts,
    );
    setNameError(nameError || null);

    const balanceError = !validateBalance(balance);
    setBalanceError(balanceError);

    if (!nameError && !balanceError) {
      if (accountId) {
        // The type moves the account in or out of the budget only when it is
        // changed here.
        const previousType =
          savedType ?? (offbudget ? 'investments' : 'checking');
        const isOffBudget =
          accountType === previousType
            ? offbudget
            : OFF_BUDGET_TYPES.includes(accountType);
        updateAccount.mutate(
          {
            account: {
              id: accountId,
              name: accountName,
              include_in_total: includeInTotal ? 1 : 0,
              offbudget: isOffBudget ? 1 : 0,
            },
          },
          {
            onSuccess: async () => {
              try {
                await saveAccountLook(accountId);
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
          balance: toRelaxedNumber(balance || '0'),
          offBudget: OFF_BUDGET_TYPES.includes(accountType) || offbudget,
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
              await saveAccountLook(id);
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
      <Modal name="add-local-account" presentation="page">
        {({ state }) => (
          <Form data-account-form onSubmit={onSubmit}>
            <View
              style={{
                height: 56,
                flexShrink: 0,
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
                {accountId ? t('Edit account') : <Trans>Nova Conta</Trans>}
              </Text>
            </View>

            <View style={{ padding: spacing.lg, gap: spacing.md }}>
              {!accountId && (
                <View>
                  <FieldLabel
                    title={t('Saldo atual da conta')}
                    flush
                    style={{ padding: 0 }}
                  />
                  <View
                    style={{
                      ...mobileFieldStyle,
                      width: 'auto',
                      flexDirection: 'row',
                      alignItems: 'baseline',
                      gap: spacing.sm,
                      padding: '8px 12px',
                    }}
                  >
                    <Input
                      name="balance"
                      aria-label={t('Saldo atual da conta')}
                      {...balanceInput}
                      className={borderlessInputClassName}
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
              )}

              <View>
                <FieldLabel
                  title={t('Descrição')}
                  flush
                  style={{ padding: 0 }}
                />
                <View
                  style={{
                    ...mobileFieldStyle,
                    width: 'auto',
                    flexDirection: 'row',
                    alignItems: 'center',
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
                {nameError && (
                  <FormError style={{ color: theme.errorText }}>
                    {nameError}
                  </FormError>
                )}
              </View>

              <View>
                <FieldLabel
                  title={t('Tipo da conta')}
                  flush
                  style={{ padding: 0 }}
                />
                <Button
                  variant="bare"
                  onPress={() => setShowAccountTypes(true)}
                  style={{
                    ...mobileFieldStyle,
                    justifyContent: 'flex-start',
                    gap: spacing.md,
                  }}
                >
                  <Text style={{ flex: 1, textAlign: 'left' }}>
                    {selectedAccountType.label}
                  </Text>
                  <Text style={{ color: theme.pageTextSubdued }}>›</Text>
                </Button>
              </View>

              <View>
                <FieldLabel
                  title={t('Institution')}
                  flush
                  style={{ padding: 0 }}
                />
                <Button
                  variant="bare"
                  onPress={() => setShowInstitutions(true)}
                  style={{
                    ...mobileFieldStyle,
                    justifyContent: 'flex-start',
                    gap: spacing.md,
                  }}
                >
                  {institution && <InstitutionLogo id={institution} />}
                  <Text style={{ flex: 1, textAlign: 'left' }}>
                    {institution === OTHER_INSTITUTION_ID
                      ? t('Outros')
                      : (INSTITUTIONS.find(item => item.id === institution)
                          ?.name ?? t('Selecionar instituição'))}
                  </Text>
                  <Text style={{ color: theme.pageTextSubdued }}>›</Text>
                </Button>
              </View>

              <View>
                <FieldLabel
                  title={t('Cor da conta')}
                  flush
                  style={{ padding: 0 }}
                />
                <View
                  style={{
                    ...mobileFieldStyle,
                    width: 'auto',
                    justifyContent: 'center',
                  }}
                >
                  <ColorPicker
                    recentLabel={t('Recentes')}
                    saveLabel={t('Save')}
                    cancelLabel={t('Cancel')}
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

              <View>
                <label style={checkRowStyle}>
                  <Text style={{ flex: 1 }}>
                    <Trans>Aparecer na tela inicial</Trans>
                  </Text>
                  <Checkbox
                    id="show-on-home"
                    checked={showOnHome}
                    onChange={() => {
                      // What is on the home screen counts in its total.
                      if (!showOnHome) setIncludeInTotal(true);
                      setShowOnHome(!showOnHome);
                    }}
                  />
                </label>
                <label
                  style={{
                    ...checkRowStyle,
                    ...(showOnHome && { opacity: 0.5 }),
                  }}
                >
                  <Text style={{ flex: 1 }}>
                    <Trans>Aparecer no total</Trans>
                  </Text>
                  <Checkbox
                    id="include-in-total"
                    checked={includeInTotal}
                    disabled={showOnHome}
                    onChange={() => setIncludeInTotal(!includeInTotal)}
                  />
                </label>
              </View>
            </View>

            {showInstitutions && (
              <InstitutionPicker
                selected={institution}
                onSelect={id => {
                  setInstitution(id);
                  setShowInstitutions(false);
                }}
                onClose={() => setShowInstitutions(false)}
              />
            )}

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
                padding: `0 ${spacing.lg}px`,
                paddingBottom: `calc(${spacing.lg}px + env(safe-area-inset-bottom))`,
              }}
            >
              <Button
                type="submit"
                variant="primary"
                aria-label={accountId ? t('Save') : t('Create account')}
                style={{ minHeight: styles.mobileMinHeight }}
              >
                <Trans>Save</Trans>
              </Button>
            </View>
          </Form>
        )}
      </Modal>
    );
  }

  return (
    <Modal name="add-local-account">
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
