import React, { Fragment, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocation, useParams, useSearchParams } from 'react-router';

import { Button } from '@myfinances/components/button';
import { styles } from '@myfinances/components/styles';
import type { CSSProperties } from '@myfinances/components/styles';
import { Text } from '@myfinances/components/text';
import { theme } from '@myfinances/components/theme';
import { View } from '@myfinances/components/view';
import { send } from '@myfinances/core/platform/client/connection';
import type { AccountEntity } from '@myfinances/core/types/models';

import { useReopenAccountMutation, useUpdateAccountMutation } from '#accounts';
import { isAccountFailedSync } from '#accounts/syncStatus';
import { MobileBackButton } from '#components/mobile/MobileBackButton';
import { AddTransactionButton } from '#components/mobile/transactions/AddTransactionButton';
import { MobilePageHeader, Page } from '#components/Page';
import { useCreditCards } from '#credit-cards';
import { useAccount } from '#hooks/useAccount';
import { useAccounts } from '#hooks/useAccounts';
import { useSyncedPref } from '#hooks/useSyncedPref';
import {
  collapseModals,
  openAccountCloseModal,
  pushModal,
} from '#modals/modalsSlice';
import { useDispatch, useSelector } from '#redux';
import { getDefaultAccountColor } from '#util/accountColor';

import { AccountTransactions } from './AccountTransactions';
import { AdjustBalance } from './AdjustBalance';
import { AllAccountTransactions } from './AllAccountTransactions';
import { MonthlyTransactions } from './MonthlyTransactions';
import { OffBudgetAccountTransactions } from './OffBudgetAccountTransactions';
import { OnBudgetAccountTransactions } from './OnBudgetAccountTransactions';
import { TransactionFilter } from './TransactionFilter';

// The header takes the card's color, with text that can be read on it.
function getCardHeaderStyle(color: string) {
  const [red, green, blue] = [1, 3, 5].map(start =>
    parseInt(color.slice(start, start + 2), 16),
  );
  const isLight = red * 0.299 + green * 0.587 + blue * 0.114 > 160;
  return {
    backgroundColor: color,
    // The background is the user's own color, the same in any theme.
    // oxlint-disable-next-line myfinances/no-color-literals
    '& *': { color: isLight ? 'black' : 'white' },
  };
}

export function AccountPage() {
  const { t } = useTranslation();
  const [_numberFormat] = useSyncedPref('numberFormat');
  const numberFormat = _numberFormat || 'comma-dot';
  const [hideFraction] = useSyncedPref('hideFraction');

  const { id: accountIdParam } = useParams();
  const location = useLocation();
  const hasReportFilters = (location.state?.filterConditions?.length ?? 0) > 0;

  const account = useAccount(accountIdParam || '');
  const [searchParams] = useSearchParams();
  const accountFilterId = searchParams.get('account');
  const { data: accounts = [] } = useAccounts();
  const filteredAccount =
    accountIdParam === 'all'
      ? accounts.find(item => item.id === accountFilterId)
      : undefined;
  const { data: cards = [] } = useCreditCards();
  const card = cards.find(item => item.card_account_id === account?.id);

  const nameFromId = useCallback(
    (id: string | undefined) => {
      switch (id) {
        case 'onbudget':
          return t('On Budget Accounts');
        case 'offbudget':
          return t('Off Budget Accounts');
        case 'uncategorized':
          return t('Uncategorized');
        case 'closed':
          return t('Closed Accounts');
        default:
          return t('All Accounts');
      }
    },
    [t],
  );

  return (
    <Page
      header={
        <MobilePageHeader
          style={
            account && card
              ? getCardHeaderStyle(
                  card.color || getDefaultAccountColor(card.name),
                )
              : {
                  backgroundColor: account
                    ? theme.accent
                    : theme.mobileHeaderBackground,
                }
          }
          title={
            account && card ? (
              card.name
            ) : account ? (
              <AccountHeader account={account} />
            ) : accountIdParam === 'all' ? (
              <NameOnlyHeader
                name={
                  filteredAccount ? filteredAccount.name : t('All Accounts')
                }
              />
            ) : (
              <NameOnlyHeader name={nameFromId(accountIdParam)} />
            )
          }
          leftContent={<MobileBackButton />}
          rightContent={
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              {(accountIdParam === 'all' || account) && !hasReportFilters && (
                <TransactionFilter
                  showAccounts={accountIdParam === 'all'}
                  showType={accountIdParam !== 'all'}
                />
              )}
              <AddTransactionButton accountId={account?.id} />
            </View>
          }
        />
      }
      padding={0}
    >
      {/* This key forces the whole table rerender when the number format changes */}
      <Fragment key={numberFormat + hideFraction}>
        {account ? (
          <>
            {/* A card is adjusted by its invoice, on the cards screen. */}
            {!card && <AdjustBalance accountId={account.id} />}
            <AccountTransactions account={account} card={card} />
          </>
        ) : accountIdParam === 'onbudget' ? (
          <OnBudgetAccountTransactions />
        ) : accountIdParam === 'offbudget' ? (
          <OffBudgetAccountTransactions />
        ) : accountIdParam === 'all' && !hasReportFilters ? (
          <MonthlyTransactions />
        ) : (
          <AllAccountTransactions />
        )}
      </Fragment>
    </Page>
  );
}

function AccountHeader({ account }: { readonly account: AccountEntity }) {
  const { t } = useTranslation();
  const syncingAccountIds = useSelector(state => state.account.accountsSyncing);
  const pending = syncingAccountIds.includes(account.id);
  const failed = isAccountFailedSync(account);

  const dispatch = useDispatch();
  const { mutate: updateAccount } = useUpdateAccountMutation();

  const onSave = useCallback(
    (account: AccountEntity) => {
      updateAccount({ account });
    },
    [updateAccount],
  );

  const onSaveNotes = useCallback(async (id: string, notes: string) => {
    await send('notes-save', { id, note: notes });
  }, []);

  const onEditNotes = useCallback(
    (id: string) => {
      dispatch(
        pushModal({
          modal: {
            name: 'notes',
            options: {
              id: `account-${id}`,
              name: account.name,
              onSave: onSaveNotes,
            },
          },
        }),
      );
    },
    [account.name, dispatch, onSaveNotes],
  );

  const onCloseAccount = useCallback(() => {
    void dispatch(openAccountCloseModal({ accountId: account.id }));
  }, [account.id, dispatch]);

  const { mutate: reopenAccount } = useReopenAccountMutation();

  const onReopenAccount = useCallback(() => {
    reopenAccount({ id: account.id });
  }, [account.id, reopenAccount]);

  const [, setSearchParams] = useSearchParams();

  const onReconcile = useCallback(() => {
    dispatch(
      pushModal({
        modal: {
          name: 'account-reconcile',
          options: {
            accountId: account.id,
            onReconcile: (amount: number) => {
              setSearchParams(
                prev => {
                  prev.set('reconcile', String(amount));
                  return prev;
                },
                { replace: true },
              );
              dispatch(
                collapseModals({
                  rootModalName: 'account-menu',
                }),
              );
            },
          },
        },
      }),
    );
  }, [account.id, dispatch, setSearchParams]);

  const onClick = useCallback(() => {
    dispatch(
      pushModal({
        modal: {
          name: 'account-menu',
          options: {
            accountId: account.id,
            onSave,
            onEditNotes,
            onCloseAccount,
            onReopenAccount,
            onReconcile,
          },
        },
      }),
    );
  }, [
    account.id,
    dispatch,
    onCloseAccount,
    onEditNotes,
    onReconcile,
    onReopenAccount,
    onSave,
  ]);

  return (
    <View
      style={{
        flexDirection: 'row',
      }}
    >
      {account.bank && (
        <View
          style={{
            margin: 'auto',
            marginRight: 5,
            width: 8,
            height: 8,
            borderRadius: 8,
            flexShrink: 0,
            backgroundColor: pending
              ? theme.sidebarItemBackgroundPending
              : failed
                ? theme.sidebarItemBackgroundFailed
                : theme.sidebarItemBackgroundPositive,
            transition: 'transform .3s',
          }}
        />
      )}
      <Button variant="bare" onPress={onClick}>
        <Text
          size="extra-large"
          style={{
            fontWeight: 500,
            ...styles.underlinedText,
            ...(styles.lineClamp(2) as CSSProperties),
          }}
        >
          {account.closed
            ? t('Closed: {{accountName}}', { accountName: account.name })
            : account.name}
        </Text>
      </Button>
    </View>
  );
}

function NameOnlyHeader({ name }: { readonly name: string }) {
  return (
    <View
      style={{
        flexDirection: 'row',
      }}
    >
      <Text style={{ ...(styles.lineClamp(2) as CSSProperties) }}>{name}</Text>
    </View>
  );
}
