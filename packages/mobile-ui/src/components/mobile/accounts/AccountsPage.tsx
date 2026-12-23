import { forwardRef, useCallback, useMemo, useRef, useState } from 'react';
import type { ComponentPropsWithoutRef, CSSProperties } from 'react';
import type { DragItem } from 'react-aria';
import {
  DropIndicator,
  ListBox,
  ListBoxItem,
  useDragAndDrop,
} from 'react-aria-components';
import { Trans, useTranslation } from 'react-i18next';
import { Navigate, useLocation } from 'react-router';

import { Button } from '@actual-app/components/button';
import {
  SvgAdd,
  SvgCheveronDown,
  SvgCheveronRight,
  SvgCog,
  SvgPiggyBank,
} from '@actual-app/components/icons/v1';
import { styles } from '@actual-app/components/styles';
import { Text } from '@actual-app/components/text';
import { TextOneLine } from '@actual-app/components/text-one-line';
import { theme } from '@actual-app/components/theme';
import { View } from '@actual-app/components/view';
import * as monthUtils from '@actual-app/core/shared/months';
import type { AccountEntity } from '@actual-app/core/types/models';
import { css } from '@emotion/css';

import { useMoveAccountMutation, useSyncAndDownloadMutation } from '#accounts';
import { isAccountFailedSync } from '#accounts/syncStatus';
import { makeAmountFullStyle } from '#components/budget/util';
import { FinancialText } from '#components/FinancialText';
import { MobileMonthPicker } from '#components/mobile/MobileMonthPicker';
import { MOBILE_NAV_HEIGHT } from '#components/mobile/MobileNavTabs';
import { PullToRefresh } from '#components/mobile/PullToRefresh';
import { MobilePageHeader, Page } from '#components/Page';
import { PrivacyFilter } from '#components/PrivacyFilter';
import { CellValue, CellValueText } from '#components/spreadsheet/CellValue';
import { useCreditCards } from '#credit-cards';
import { useAccountBalances } from '#hooks/useAccountBalances';
import { useAccountBalanceSummary } from '#hooks/useAccountBalanceSummary';
import { useAccounts } from '#hooks/useAccounts';
import { useFormat } from '#hooks/useFormat';
import { useLocalPref } from '#hooks/useLocalPref';
import { useNavigate } from '#hooks/useNavigate';
import { useSyncedPref } from '#hooks/useSyncedPref';
import { pushModal, replaceModal } from '#modals/modalsSlice';
import { useDispatch, useSelector } from '#redux';
import type { Binding, SheetFields } from '#spreadsheet';
import * as bindings from '#spreadsheet/bindings';
import { formatAccountAmount } from '#util/formatAccountAmount';

const ROW_HEIGHT = 44;

const ACCOUNT_COLORS = [
  '#26a69a',
  '#8859ce',
  '#2196f3',
  '#66bb6a',
  '#febb05',
  '#ef5350',
];

function getAccountDotColor(name: string) {
  let hash = 0;
  for (let index = 0; index < name.length; index++) {
    hash = (hash * 31 + name.charCodeAt(index)) >>> 0;
  }
  return ACCOUNT_COLORS[hash % ACCOUNT_COLORS.length];
}

// Virtual account id for the all-accounts transaction list (/accounts/all)
export const ALL_ACCOUNTS_ID = 'all';

type AccountHeaderProps<SheetFieldName extends SheetFields<'account'>> = {
  id: string;
  name: string;
  amount: Binding<'account', SheetFieldName>;
  style?: CSSProperties;
  showCheveronDown?: boolean;
  onPress?: () => void;
};

function AccountHeader<SheetFieldName extends SheetFields<'account'>>({
  id,
  name,
  amount,
  style = {},
  showCheveronDown = false,
  onPress,
}: AccountHeaderProps<SheetFieldName>) {
  const { t } = useTranslation();
  const navigate = useNavigate();

  const Cheveron = showCheveronDown ? SvgCheveronDown : SvgCheveronRight;

  return (
    <Button
      variant="bare"
      aria-label={t('View {{name}} transactions', { name })}
      onPress={onPress ? onPress : () => navigate(`/accounts/${id}`)}
      style={{
        height: ROW_HEIGHT,
        width: '100%',
        padding: '0 18px',
        color: theme.pageTextLight,
        ...style,
      }}
      // to match the feel of the other account buttons
      className={css([
        {
          '&[data-pressed], &[data-hovered]': {
            backgroundColor: 'transparent',
            transform: 'translateY(1px)',
          },
        },
      ])}
    >
      <View style={{ flex: 1, alignItems: 'center', flexDirection: 'row' }}>
        <Text size="extra-large" data-testid="name">
          {name}
        </Text>
        <Cheveron
          style={{
            flexShrink: 0,
            color: theme.pageTextLight,
            marginLeft: 5,
          }}
          width={styles.text.fontSize}
          height={styles.text.fontSize}
        />
      </View>
      <CellValue binding={amount} type="financial">
        {props => (
          <CellValueText<'account', SheetFieldName>
            {...props}
            style={{ ...styles.text }}
          />
        )}
      </CellValue>
    </Button>
  );
}

type AccountListItemProps = ComponentPropsWithoutRef<
  typeof ListBoxItem<AccountEntity>
> & {
  isUpdated: boolean;
  isConnected: boolean;
  isPending: boolean;
  isFailed: boolean;
  getBalanceQuery: (
    accountId: AccountEntity['id'],
  ) => Binding<'balance', `selected-balance-${string}`>;
  getProjectedBalanceQuery: (
    accountId: AccountEntity['id'],
  ) => Binding<'balance', `selected-balance-${string}`>;
  pendingByAccount: Map<string, number> | null;
  onSelect: (account: AccountEntity) => void;
  onEdit: (account: AccountEntity) => void;
};

function AccountListItem({
  isUpdated,
  getBalanceQuery,
  getProjectedBalanceQuery,
  pendingByAccount,
  onSelect,
  onEdit,
  ...props
}: AccountListItemProps) {
  const { value: account } = props;
  const { t } = useTranslation();
  const format = useFormat();
  const [showSettings, setShowSettings] = useState(false);
  const didSwipe = useRef(false);
  const swipeStart = useRef<{ x: number; y: number } | null>(null);

  function startSwipe(x: number, y: number) {
    swipeStart.current = { x, y };
    didSwipe.current = false;
  }

  function moveSwipe(x: number, y: number, last = false) {
    if (!swipeStart.current) return false;
    const dx = x - swipeStart.current.x;
    const dy = y - swipeStart.current.y;
    if (Math.abs(dx) < 40 || Math.abs(dx) <= Math.abs(dy)) return false;
    didSwipe.current = true;
    if (last) {
      setShowSettings(dx > 0);
      swipeStart.current = null;
    }
    return true;
  }

  if (!account) {
    return null;
  }

  return (
    <ListBoxItem
      textValue={account.name}
      className={css({
        borderBottom: `1px solid ${theme.tableBorder}`,
        '&:last-child': {
          borderBottom: 'none',
        },
      })}
      {...props}
    >
      {itemProps => (
        <View
          style={{ flexDirection: 'row', touchAction: 'pan-y' }}
          onTouchStartCapture={event => {
            const touch = event.touches[0];
            if (touch) startSwipe(touch.clientX, touch.clientY);
          }}
          onTouchMoveCapture={event => {
            const touch = event.touches[0];
            if (touch && moveSwipe(touch.clientX, touch.clientY)) {
              event.stopPropagation();
            }
          }}
          onTouchEndCapture={event => {
            const touch = event.changedTouches[0];
            if (touch && moveSwipe(touch.clientX, touch.clientY, true)) {
              event.stopPropagation();
            }
            swipeStart.current = null;
          }}
          onTouchCancelCapture={() => {
            swipeStart.current = null;
          }}
          onPointerDownCapture={event => {
            if (event.pointerType !== 'mouse') return;
            startSwipe(event.clientX, event.clientY);
            event.currentTarget.setPointerCapture?.(event.pointerId);
          }}
          onPointerMoveCapture={event => {
            if (
              event.pointerType === 'mouse' &&
              moveSwipe(event.clientX, event.clientY)
            ) {
              event.stopPropagation();
            }
          }}
          onPointerUpCapture={event => {
            if (event.pointerType !== 'mouse') return;
            if (moveSwipe(event.clientX, event.clientY, true)) {
              event.stopPropagation();
            }
            swipeStart.current = null;
          }}
        >
          <Button
            {...itemProps}
            style={{
              height: ROW_HEIGHT,
              flex: 1,
              minWidth: 0,
              backgroundColor: theme.tableBackground,
              border: 'none',
              borderRadius: 0,
              paddingLeft: 12,
              paddingRight: 12,
            }}
            data-testid="account-list-item"
            onPress={() => {
              if (didSwipe.current) {
                didSwipe.current = false;
                return;
              }
              onSelect(account);
            }}
          >
            <View
              style={{
                flex: 1,
                alignItems: 'center',
                flexDirection: 'row',
              }}
            >
              <View
                style={{
                  backgroundColor: getAccountDotColor(account.name),
                  marginRight: '6px',
                  width: 16,
                  flexShrink: 0,
                  height: 16,
                  borderRadius: 16,
                  opacity: 1,
                }}
              />
              <TextOneLine
                style={{
                  ...styles.text,
                  fontSize: 15,
                  fontWeight: 600,
                  color: isUpdated ? theme.mobileAccountText : theme.pillText,
                }}
                data-testid="account-name"
              >
                {account.name}
              </TextOneLine>
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              <CellValue binding={getBalanceQuery(account.id)} type="financial">
                {props =>
                  props.value == null ? (
                    <Trans>Loading...</Trans>
                  ) : (
                    <CellValueText<'balance', `selected-balance-${string}`>
                      {...props}
                      formatter={value => formatAccountAmount(value, format)}
                      style={{
                        fontSize: 15,
                        ...makeAmountFullStyle(props.value, {
                          positiveColor: theme.numberPositive,
                          negativeColor: theme.numberNegative,
                          zeroColor: theme.numberNeutral,
                        }),
                      }}
                      data-testid="account-balance"
                    />
                  )
                }
              </CellValue>
              {pendingByAccount == null ? (
                <Text style={{ fontSize: 11, color: theme.pageTextSubdued }}>
                  <Trans>Loading...</Trans>
                </Text>
              ) : (
                <View
                  style={{ flexDirection: 'row', gap: 4, alignItems: 'center' }}
                >
                  <Text style={{ fontSize: 11, color: theme.pageTextSubdued }}>
                    <Trans>Projected</Trans>:
                  </Text>
                  <CellValue
                    binding={getProjectedBalanceQuery(account.id)}
                    type="financial"
                  >
                    {props =>
                      props.value == null ? (
                        <Trans>Loading...</Trans>
                      ) : (
                        <CellValueText<'balance', `selected-balance-${string}`>
                          {...props}
                          formatter={value =>
                            formatAccountAmount(
                              value - (pendingByAccount.get(account.id) ?? 0),
                              format,
                            )
                          }
                          style={{ fontSize: 11, color: theme.pageTextSubdued }}
                          data-testid="account-projected-balance"
                        />
                      )
                    }
                  </CellValue>
                </View>
              )}
            </View>
          </Button>
          {showSettings && (
            <Button
              variant="bare"
              aria-label={t('Edit account')}
              style={{ width: 44, height: ROW_HEIGHT, flexShrink: 0 }}
              onPress={() => onEdit(account)}
            >
              <SvgCog width={20} height={20} />
            </Button>
          )}
        </View>
      )}
    </ListBoxItem>
  );
}

function EmptyMessage({ onAddAccount }: { onAddAccount: () => void }) {
  return (
    <View
      style={{
        minHeight: `calc(100vh - ${MOBILE_NAV_HEIGHT}px - 140px)`,
        alignItems: 'center',
        justifyContent: 'center',
        padding: 30,
        gap: 15,
      }}
    >
      <SvgPiggyBank
        width={70}
        height={70}
        style={{ color: theme.pageTextSubdued }}
      />
      <Text
        style={{
          ...styles.largeText,
          fontWeight: 600,
          textAlign: 'center',
        }}
      >
        <Trans>Add your first account</Trans>
      </Text>
      <Button
        variant="primary"
        style={{
          padding: '12px 20px',
          fontSize: 15,
          minHeight: styles.mobileMinHeight,
          marginTop: 10,
        }}
        onPress={onAddAccount}
      >
        <Trans>Add account</Trans>
      </Button>
    </View>
  );
}

type AllAccountListProps = {
  accounts: AccountEntity[];
  month: string;
  onChangeMonth: (month: string) => void;
  getAccountBalance: (
    accountId: AccountEntity['id'],
  ) => Binding<'balance', `selected-balance-${string}`>;
  getAccountProjectedBalance: (
    accountId: AccountEntity['id'],
  ) => Binding<'balance', `selected-balance-${string}`>;
  getClosedAccountsBalance: () => Binding<'account', 'closed-accounts-balance'>;
  onAddAccount: () => void;
  onOpenAccount: (account: AccountEntity) => void;
  onEditAccount: (account: AccountEntity) => void;
  onSync: () => Promise<void>;
};

function AllAccountList({
  accounts,
  month,
  onChangeMonth,
  getAccountBalance,
  getAccountProjectedBalance,
  getClosedAccountsBalance,
  onAddAccount,
  onOpenAccount,
  onEditAccount,
  onSync,
}: AllAccountListProps) {
  const { t } = useTranslation();
  const format = useFormat();
  const { cleared, pendingByAccount } = useAccountBalanceSummary(month);
  const activeAccounts = accounts.filter(account => account.closed === 0);
  const closedAccounts = accounts.filter(account => account.closed === 1);
  const accountBalances = useAccountBalances(
    activeAccounts.map(account => account.id),
    month,
  );
  const [accountSort = 'custom'] = useLocalPref('ui.accountSort');

  const sortAccounts = useCallback(
    (items: AccountEntity[]) => {
      if (accountSort === 'custom') {
        return items;
      }

      return [...items].sort((a, b) => {
        if (accountSort === 'name-asc') {
          return a.name.localeCompare(b.name);
        }
        if (accountSort === 'name-desc') {
          return b.name.localeCompare(a.name);
        }

        const balanceA = accountBalances[a.id] ?? 0;
        const balanceB = accountBalances[b.id] ?? 0;
        return accountSort === 'balance-desc'
          ? balanceB - balanceA
          : balanceA - balanceB;
      });
    },
    [accountBalances, accountSort],
  );

  const sortedActiveAccounts = useMemo(
    () => sortAccounts(activeAccounts),
    [activeAccounts, sortAccounts],
  );
  const sortedClosedAccounts = useMemo(
    () => sortAccounts(closedAccounts),
    [closedAccounts, sortAccounts],
  );

  const closedAccountsRef = useRef<HTMLDivElement | null>(null);
  const [showClosedAccounts, setShowClosedAccountsPref] = useLocalPref(
    'ui.showClosedAccounts',
  );

  const onToggleClosedAccounts = () => {
    const toggledState = !showClosedAccounts;
    setShowClosedAccountsPref(toggledState);
    if (toggledState) {
      // Make sure to scroll to the closed accounts when the user presses
      // on the account header, otherwise it's not clear that the accounts are there.
      // Delay the scroll until the component is rendered, otherwise the scroll
      // won't work.
      setTimeout(() => {
        closedAccountsRef.current?.scrollIntoView({ behavior: 'smooth' });
      });
    }
  };

  return (
    <Page
      header={
        <MobilePageHeader
          title={t('Accounts')}
          rightContent={
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <Button
                variant="bare"
                aria-label={t('Add account')}
                style={{ margin: 8 }}
                onPress={onAddAccount}
              >
                <SvgAdd width={20} height={20} />
              </Button>
            </View>
          }
        />
      }
      padding={0}
    >
      <View style={{ paddingTop: 10 }}>
        <MobileMonthPicker month={month} onChange={onChangeMonth} />
      </View>
      {accounts.length === 0 ? (
        <EmptyMessage onAddAccount={onAddAccount} />
      ) : (
        <PullToRefresh onRefresh={onSync}>
          <View
            aria-label={t('Account list')}
            style={{ paddingBottom: MOBILE_NAV_HEIGHT }}
          >
            <View
              data-testid="accounts-summary"
              style={{
                alignItems: 'center',
                gap: 1,
                margin: '2px 12px 6px',
                padding: '4px 12px',
                borderWidth: 0,
                borderRadius: 0,
                backgroundColor: 'transparent',
              }}
            >
              <Text style={{ color: theme.pageTextSubdued }}>
                <Trans>Cleared balance in accounts</Trans>
              </Text>
              {cleared == null ? (
                <Trans>Loading...</Trans>
              ) : (
                <PrivacyFilter>
                  <FinancialText style={{ fontSize: 22, fontWeight: 700 }}>
                    {formatAccountAmount(cleared, format)}
                  </FinancialText>
                </PrivacyFilter>
              )}
            </View>
            <AccountList
              aria-label={t('Accounts')}
              accounts={sortedActiveAccounts}
              getAccountBalance={getAccountBalance}
              getAccountProjectedBalance={getAccountProjectedBalance}
              pendingByAccount={pendingByAccount}
              onOpenAccount={onOpenAccount}
              onEditAccount={onEditAccount}
            />
            {closedAccounts.length > 0 && (
              <AccountHeader
                id="closed"
                name={t('Closed')}
                onPress={onToggleClosedAccounts}
                amount={getClosedAccountsBalance()}
                style={{ marginTop: 30 }}
                showCheveronDown={showClosedAccounts}
              />
            )}
            {showClosedAccounts && (
              <AccountList
                aria-label={t('Closed accounts')}
                accounts={sortedClosedAccounts}
                getAccountBalance={getAccountBalance}
                getAccountProjectedBalance={getAccountProjectedBalance}
                pendingByAccount={pendingByAccount}
                onOpenAccount={onOpenAccount}
                onEditAccount={onEditAccount}
                ref={el => {
                  if (el) closedAccountsRef.current = el;
                }}
              />
            )}
          </View>
        </PullToRefresh>
      )}
    </Page>
  );
}

type AccountListProps = {
  'aria-label': string;
  accounts: AccountEntity[];
  getAccountBalance: (
    accountId: AccountEntity['id'],
  ) => Binding<'balance', `selected-balance-${string}`>;
  getAccountProjectedBalance: (
    accountId: AccountEntity['id'],
  ) => Binding<'balance', `selected-balance-${string}`>;
  pendingByAccount: Map<string, number> | null;
  onOpenAccount: (account: AccountEntity) => void;
  onEditAccount: (account: AccountEntity) => void;
};

const AccountList = forwardRef<HTMLDivElement, AccountListProps>(
  (
    {
      'aria-label': ariaLabel,
      accounts,
      getAccountBalance: getBalanceBinding,
      getAccountProjectedBalance,
      pendingByAccount,
      onOpenAccount,
      onEditAccount,
    }: AccountListProps,
    ref,
  ) => {
    const syncingAccountIds = useSelector(
      state => state.account.accountsSyncing,
    );
    const updatedAccounts = useSelector(state => state.account.updatedAccounts);

    const moveAccount = useMoveAccountMutation();

    const { dragAndDropHooks } = useDragAndDrop({
      getItems: keys =>
        [...keys].map(
          key =>
            ({
              'text/plain': key as AccountEntity['id'],
            }) as DragItem,
        ),
      renderDropIndicator: target => {
        return (
          <DropIndicator
            target={target}
            className={css({
              '&[data-drop-target]': {
                height: 4,
                backgroundColor: theme.tableBorderSeparator,
                opacity: 1,
                borderRadius: 4,
              },
            })}
          />
        );
      },
      onReorder: e => {
        const [key] = e.keys;
        const accountIdToMove = key as AccountEntity['id'];
        const targetAccountId = e.target.key as AccountEntity['id'];

        if (e.target.dropPosition === 'before') {
          moveAccount.mutate({
            id: accountIdToMove,
            targetId: targetAccountId,
          });
        } else if (e.target.dropPosition === 'after') {
          const targetAccountIndex = accounts.findIndex(
            account => account.id === e.target.key,
          );
          if (targetAccountIndex === -1) {
            throw new Error(
              `Internal error: account with ID ${targetAccountId} not found.`,
            );
          }

          const nextToTargetAccount = accounts[targetAccountIndex + 1];

          moveAccount.mutate({
            id: accountIdToMove,
            // Due to the way `moveAccount` works, we use the account next to the
            // actual target account here because `moveAccount` always shoves the
            // account *before* the target account.
            // On the other hand, using `null` as `targetId`moves the account
            // to the end of the list.
            targetId: nextToTargetAccount?.id || null,
          });
        }
      },
    });
    return (
      <ListBox
        aria-label={ariaLabel}
        items={accounts}
        dependencies={[
          syncingAccountIds,
          updatedAccounts,
          getBalanceBinding,
          getAccountProjectedBalance,
          pendingByAccount,
        ]}
        dragAndDropHooks={dragAndDropHooks}
        ref={ref}
        style={{
          display: 'flex',
          flexDirection: 'column',
          margin: '0',
          border: 'none',
          borderRadius: 0,
          overflow: 'hidden',
        }}
      >
        {account => (
          <AccountListItem
            key={account.id}
            id={account.id}
            value={account}
            isUpdated={updatedAccounts && updatedAccounts.includes(account.id)}
            isConnected={!!account.bank}
            isPending={syncingAccountIds.includes(account.id)}
            isFailed={isAccountFailedSync(account)}
            getBalanceQuery={getBalanceBinding}
            getProjectedBalanceQuery={getAccountProjectedBalance}
            pendingByAccount={pendingByAccount}
            onSelect={onOpenAccount}
            onEdit={onEditAccount}
          />
        )}
      </ListBox>
    );
  },
);

AccountList.displayName = 'AccountList';

export function AccountsPage() {
  const location = useLocation();
  const dispatch = useDispatch();
  const { data: accounts = [] } = useAccounts();
  const { data: creditCards = [] } = useCreditCards();
  const [_numberFormat] = useSyncedPref('numberFormat');
  const numberFormat = _numberFormat || 'comma-dot';
  const [hideFraction] = useSyncedPref('hideFraction');
  const [balanceMonth, setBalanceMonth] = useLocalPref('ui.balanceMonth');
  const month = balanceMonth ?? monthUtils.currentMonth();

  const navigate = useNavigate();

  const onOpenAccount = useCallback(
    (account: AccountEntity) => {
      void navigate(`/accounts/${account.id}`);
    },
    [navigate],
  );

  const onAddAccount = useCallback(() => {
    dispatch(replaceModal({ modal: { name: 'add-account', options: {} } }));
  }, [dispatch]);

  const onEditAccount = useCallback(
    (account: AccountEntity) => {
      dispatch(
        pushModal({
          modal: {
            name: 'add-local-account',
            options: { accountId: account.id },
          },
        }),
      );
    },
    [dispatch],
  );

  const syncAndDownload = useSyncAndDownloadMutation();
  const onSync = useCallback(async () => {
    syncAndDownload.mutate({});
  }, [syncAndDownload]);

  // Drill-downs (e.g. report activity) land on /accounts with filter
  // conditions in the location state; show them as filtered transactions.
  const filterConditions = location?.state?.filterConditions || [];
  if (filterConditions.length > 0) {
    return (
      <Navigate
        to={`/accounts/${ALL_ACCOUNTS_ID}`}
        state={location.state}
        replace
      />
    );
  }

  return (
    <View style={{ flex: 1 }}>
      <AllAccountList
        // This key forces the whole table rerender when the number
        // format changes
        key={numberFormat + hideFraction + month}
        accounts={accounts.filter(
          account =>
            !creditCards.some(card => card.card_account_id === account.id),
        )}
        month={month}
        onChangeMonth={setBalanceMonth}
        getAccountBalance={accountId => ({
          name: `selected-balance-account-${accountId}`,
          query: bindings.accountBalance(accountId).query.filter({
            cleared: true,
            date: { $lte: monthUtils.lastDayOfMonth(month) },
          }),
        })}
        getAccountProjectedBalance={accountId => ({
          name: `selected-balance-projected-${accountId}`,
          query: bindings.accountBalance(accountId).query.filter({
            date: { $lte: monthUtils.lastDayOfMonth(month) },
          }),
        })}
        getClosedAccountsBalance={() => ({
          ...bindings.closedAccountBalance(),
          query: bindings
            .closedAccountBalance()
            .query.filter({
              account: {
                $oneof: accounts
                  .filter(
                    account =>
                      !creditCards.some(
                        card => card.card_account_id === account.id,
                      ),
                  )
                  .map(account => account.id),
              },
              cleared: true,
              date: { $lte: monthUtils.lastDayOfMonth(month) },
            })
            .options({ splits: 'none' }),
        })}
        onAddAccount={onAddAccount}
        onOpenAccount={onOpenAccount}
        onEditAccount={onEditAccount}
        onSync={onSync}
      />
    </View>
  );
}
