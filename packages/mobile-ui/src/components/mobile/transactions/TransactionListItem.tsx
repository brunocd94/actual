import React, { useRef } from 'react';
import type { CSSProperties } from 'react';
import { mergeProps } from 'react-aria';
import type { ListBoxItemRenderProps } from 'react-aria-components';
import { Trans, useTranslation } from 'react-i18next';

import { Button } from '@myfinances/components/button';
import {
  SvgCheckCircle1,
  SvgLockClosed,
  SvgUncheckAll,
} from '@myfinances/components/icons/v2';
import { styles } from '@myfinances/components/styles';
import { Text } from '@myfinances/components/text';
import { TextOneLine } from '@myfinances/components/text-one-line';
import { theme } from '@myfinances/components/theme';
import { View } from '@myfinances/components/view';
import { isPreviewId } from '@myfinances/core/shared/transactions';
import type { IntegerAmount } from '@myfinances/core/shared/util';
import type { TransactionEntity } from '@myfinances/core/types/models';
import {
  PressResponder,
  useLongPress,
  usePress,
} from '@react-aria/interactions';

import { makeAmountFullStyle } from '#components/budget/util';
import { SwipeToEdit } from '#components/mobile/SwipeToEdit';
import type { SwipeHandle } from '#components/mobile/SwipeToEdit';
import { useCreditCards } from '#credit-cards';
import { useAccount } from '#hooks/useAccount';
import { useAccounts } from '#hooks/useAccounts';
import { useCachedSchedules } from '#hooks/useCachedSchedules';
import { useCategories } from '#hooks/useCategories';
import { useDisplayPayee } from '#hooks/useDisplayPayee';
import { useFormat } from '#hooks/useFormat';
import { usePayeesById } from '#hooks/usePayees';
import { parseNotes } from '#notes/linkParser';
import { formatAccountAmount } from '#util/formatAccountAmount';

import { CardMarker } from './CardMarker';
import {
  getInstallmentLabel,
  parseInstallmentInfo,
  stripInstallmentMetadata,
} from './installments';
import { lookupName, Status } from './TransactionEdit';

export const ROW_HEIGHT = 52;

const getTextStyle = ({
  isPreview,
}: {
  isPreview: boolean;
}): CSSProperties => ({
  ...styles.text,
  fontSize: 14,
  ...(isPreview
    ? {
        fontStyle: 'italic',
        color: theme.pageTextLight,
      }
    : {}),
});

type TransactionListItemProps = ListBoxItemRenderProps & {
  transaction?: TransactionEntity;
  showRunningBalance?: boolean;
  runningBalance?: IntegerAmount;
  isReconciling?: boolean;
  onPress: (transaction: TransactionEntity) => void;
  onLongPress: (transaction: TransactionEntity) => void;
  onToggleCleared?: (transaction: TransactionEntity) => void;
  invoiceName?: string;
  showAccountName?: boolean;
};

export function TransactionListItem({
  showRunningBalance,
  runningBalance,
  isReconciling = false,
  onPress,
  onLongPress,
  onToggleCleared,
  invoiceName,
  showAccountName: _showAccountName,
  transaction,
  ...itemProps
}: TransactionListItemProps) {
  const { t } = useTranslation();
  const { data: { list: categories } = { list: [] } } = useCategories();
  const displayPayee = useDisplayPayee({ transaction });
  const { data: accounts = [] } = useAccounts();
  const { data: payeesById = {} } = usePayeesById();
  const { data: cards = [] } = useCreditCards();
  const format = useFormat();

  const account = useAccount(transaction?.account || '');
  const isPreview = isPreviewId(transaction?.id || '');
  const { schedules = [] } = useCachedSchedules();

  const swipeRef = useRef<SwipeHandle>(null);
  const { longPressProps } = useLongPress({
    accessibilityDescription: 'Long press to select multiple transactions',
    onLongPress: () => {
      if (isPreview || swipeRef.current?.isSwiping()) {
        return;
      }

      onLongPress(transaction!);
    },
  });

  const { pressProps } = usePress({
    onPress: () => {
      if (swipeRef.current?.consumeSwipe()) {
        return;
      }
      onPress(transaction!);
    },
  });

  if (!transaction) {
    return null;
  }

  const {
    amount,
    category: categoryId,
    cleared: isCleared,
    reconciled: isReconciled,
    is_parent: isParent,
    is_child: isChild,
    notes,
    payee: payeeId,
    forceUpcoming,
    schedule: scheduleId,
  } = transaction;

  const schedule = scheduleId
    ? schedules.find(s => s.id === scheduleId)
    : undefined;

  const previewStatus = forceUpcoming ? 'upcoming' : categoryId;

  const categoryName = lookupName(categories, categoryId);
  const transferAccount = payeeId
    ? accounts.find(
        candidate => candidate.id === payeesById[payeeId]?.transfer_acct,
      )
    : undefined;
  // An invoice still to be paid, listed on the account that pays it.
  const isProjected = transaction.id.startsWith('projected-invoice:');
  const isTransfer = !!transaction.transfer_id && !!transferAccount;
  const cardAccountIds = [transaction.account, transferAccount?.id];
  const isCard = cards.some(
    card =>
      card.card_account_id && cardAccountIds.includes(card.card_account_id),
  );
  // An invoice summed up in a single row has nothing to confirm itself.
  const isUncleared = !isPreview && !invoiceName && !isReconciled && !isCleared;
  const transferRoute =
    isTransfer && account && transferAccount
      ? amount < 0
        ? `${account.name} → ${transferAccount.name}`
        : `${transferAccount.name} → ${account.name}`
      : null;
  const specialCategory = account?.offbudget
    ? t('Off budget')
    : isTransfer
      ? t('Transfer')
      : isParent
        ? t('Split')
        : null;

  const prettyCategory = specialCategory || categoryName;
  const textStyle = getTextStyle({ isPreview });
  const cleanNotes = stripInstallmentMetadata(notes);
  const installmentInfo = parseInstallmentInfo(notes);
  const noteSegments = parseNotes(cleanNotes);
  const tags = noteSegments
    .filter(segment => segment.type === 'tag')
    .map(segment => segment.content)
    .join(' ');
  const plainNote = noteSegments
    .filter(segment => segment.type === 'text')
    .map(segment => segment.content)
    .join('')
    .trim();
  const baseDescription =
    plainNote ||
    displayPayee ||
    (isPreview ? schedule?.name : undefined) ||
    prettyCategory ||
    t('Transaction');
  const description = `${baseDescription}${getInstallmentLabel(installmentInfo) ? ` ${getInstallmentLabel(installmentInfo)}` : ''}`;

  const row = (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'stretch',
        width: '100%',
        height: ROW_HEIGHT,
        overflow: 'hidden',
        ...(isProjected && { opacity: 0.75, fontStyle: 'italic' }),
        ...(itemProps.isSelected
          ? {
              borderWidth: '0 0 0 4px',
              borderColor: theme.mobileTransactionSelected,
              borderStyle: 'solid',
            }
          : {
              borderWidth: '0 0 1px 0',
              borderColor: theme.tableBorder,
              borderStyle: 'solid',
            }),
        ...(isPreview
          ? {
              backgroundColor: theme.tableRowHeaderBackground,
            }
          : {
              backgroundColor: invoiceName
                ? theme.tableRowHeaderBackground
                : theme.tableBackground,
            }),
      }}
    >
      <PressResponder {...mergeProps(pressProps, longPressProps)}>
        <Button
          {...itemProps}
          data-testid={invoiceName ? 'card-invoice-group' : undefined}
          style={{
            userSelect: 'none',
            height: '100%',
            flex: 1,
            borderRadius: 0,
            borderWidth: 0,
            ...(isReconciling && { paddingRight: 0 }),
            ...(isPreview
              ? {
                  backgroundColor: theme.tableRowHeaderBackground,
                }
              : {
                  backgroundColor: invoiceName
                    ? theme.tableRowHeaderBackground
                    : theme.tableBackground,
                }),
          }}
        >
          <View
            style={{
              flexDirection: 'row',
              flex: 1,
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: isReconciling ? '0 0 0 8px' : '0 4px 0 8px',
            }}
          >
            <View style={{ flex: 1 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <TextOneLine
                  style={{
                    ...textStyle,
                    fontSize: 15,
                    fontWeight: '700',
                    textAlign: 'left',
                    ...(!description && !isPreview && !invoiceName
                      ? {
                          color: theme.pageTextLight,
                          fontStyle: 'italic',
                        }
                      : {}),
                  }}
                >
                  {invoiceName ? invoiceName : description}
                </TextOneLine>
              </View>
              {invoiceName ? (
                <TextOneLine
                  style={{
                    fontSize: 11,
                    color: theme.pageTextSubdued,
                    textAlign: 'left',
                  }}
                >
                  {isProjected ? (
                    <Trans>Despesa projetada</Trans>
                  ) : (
                    <Trans>Credit card invoice</Trans>
                  )}
                </TextOneLine>
              ) : isPreview ? (
                <Status status={previewStatus} isSplit={isParent || isChild} />
              ) : (
                <View
                  style={{
                    marginTop: 1,
                  }}
                >
                  <TextOneLine
                    style={{
                      fontSize: 11,
                      lineHeight: '13px',
                      color: theme.pageTextSubdued,
                      textAlign: 'left',
                    }}
                  >
                    {[
                      transferRoute || account?.name || t('All accounts'),
                      prettyCategory || t('Uncategorized'),
                      tags,
                    ]
                      .filter(Boolean)
                      .join(' | ')}
                  </TextOneLine>
                </View>
              )}
            </View>
            <View style={{ justifyContent: 'center', alignItems: 'flex-end' }}>
              <View
                style={{
                  alignItems: 'flex-end',
                }}
              >
                <Text
                  style={{
                    ...styles.tnum,
                    ...makeAmountFullStyle(amount, {
                      positiveColor: theme.numberPositive,
                      negativeColor: theme.numberNegative,
                      zeroColor: theme.numberNeutral,
                    }),
                    fontSize: 15,
                    fontWeight: 700,
                  }}
                >
                  {formatAccountAmount(amount, format)}
                </Text>
                {isCard ? (
                  <View
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 3,
                      marginTop: 1,
                    }}
                  >
                    {isUncleared && (
                      <Text
                        style={{ fontSize: 10, color: theme.numberNegative }}
                      >
                        <Trans>Não efetivado</Trans>
                      </Text>
                    )}
                    <CardMarker
                      accountIds={cardAccountIds}
                      style={{
                        marginRight: 0,
                        color: isUncleared
                          ? theme.numberNegative
                          : theme.pageTextSubdued,
                      }}
                    />
                  </View>
                ) : (
                  isUncleared && (
                    <SvgUncheckAll
                      width={12}
                      height={12}
                      style={{
                        marginTop: 3,
                        color: theme.numberNegative,
                      }}
                    />
                  )
                )}
              </View>
              {showRunningBalance && runningBalance !== undefined && (
                <Text
                  style={{
                    fontSize: 11,
                    fontWeight: '400',
                    ...styles.tnum,
                    ...makeAmountFullStyle(runningBalance, {
                      positiveColor: theme.numberPositive,
                      negativeColor: theme.numberNegative,
                      zeroColor: theme.numberNeutral,
                    }),
                  }}
                >
                  {formatAccountAmount(runningBalance, format)}
                </Text>
              )}
            </View>
          </View>
        </Button>
      </PressResponder>
      {isReconciling &&
        !isPreview &&
        (isChild ? (
          <View
            style={{
              width: 32,
              flexShrink: 0,
              justifyContent: 'center',
              alignItems: 'center',
            }}
          >
            <ClearedStatusIcon
              isReconciled={isReconciled}
              isCleared={isCleared}
            />
          </View>
        ) : (
          <Button
            variant="bare"
            aria-label={
              isReconciled
                ? t('Unlock reconciled transaction')
                : isCleared
                  ? t('Unclear transaction')
                  : t('Clear transaction')
            }
            style={{
              width: 32,
              height: '100%',
              flexShrink: 0,
              borderRadius: 0,
            }}
            onPress={() => onToggleCleared?.(transaction)}
          >
            <ClearedStatusIcon
              isReconciled={isReconciled}
              isCleared={isCleared}
            />
          </Button>
        ))}
    </View>
  );

  return (
    <SwipeToEdit
      label={t('Edit')}
      editLabel={t('Editar transação')}
      releaseLabel={t('Solte para editar')}
      isDisabled={isPreview || !!invoiceName}
      ref={swipeRef}
      onEdit={() => onPress(transaction)}
    >
      {row}
    </SwipeToEdit>
  );
}

type ClearedStatusIconProps = {
  isReconciled?: boolean;
  isCleared?: boolean;
};

function ClearedStatusIcon({
  isReconciled,
  isCleared,
}: ClearedStatusIconProps) {
  return isReconciled ? (
    <SvgLockClosed
      style={{
        width: 13,
        height: 13,
        color: theme.noticeTextLight,
      }}
    />
  ) : (
    <SvgCheckCircle1
      style={{
        width: 13,
        height: 13,
        color: isCleared ? theme.noticeTextLight : theme.pageTextSubdued,
      }}
    />
  );
}
