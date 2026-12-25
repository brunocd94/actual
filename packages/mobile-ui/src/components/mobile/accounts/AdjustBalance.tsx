import { useState } from 'react';
import { Trans, useTranslation } from 'react-i18next';

import { Button } from '@myfinances/components/button';
import { send } from '@myfinances/core/platform/client/connection';
import * as monthUtils from '@myfinances/core/shared/months';
import { q } from '@myfinances/core/shared/query';

import { AdjustAmountDialog } from '#components/mobile/AdjustAmountDialog';
import { useQuickStatus } from '#hooks/useQuickStatus';
import { aqlQuery } from '#queries/aqlQuery';

// For what the bank adds or takes on its own, such as a daily yield.
export function AdjustBalance({ accountId }: { accountId: string }) {
  const { t } = useTranslation();
  const { showSuccess, showError } = useQuickStatus();
  // The cleared balance, read when the dialog is asked for.
  const [current, setCurrent] = useState<number | null>(null);

  async function open() {
    const { data } = await aqlQuery(
      q('transactions')
        .filter({
          account: accountId,
          cleared: true,
          date: { $lte: monthUtils.currentDay() },
        })
        .calculate({ $sum: '$amount' }),
    );
    setCurrent(Number(data ?? 0));
  }

  async function adjust(balance: number) {
    setCurrent(null);
    try {
      await send('account-adjust-balance', { id: accountId, balance });
      showSuccess(t('Saldo ajustado com sucesso'));
    } catch (error) {
      console.error('Unable to adjust balance:', error);
      showError(t('Não foi possível ajustar o saldo'), {
        expected: t('o saldo da conta passar a ser o valor informado.'),
        error,
      });
    }
  }

  return (
    <>
      <Button
        onPress={() => void open()}
        style={{ alignSelf: 'center', flexShrink: 0, margin: '8px 0' }}
      >
        <Trans>Ajustar saldo</Trans>
      </Button>
      {current != null && (
        <AdjustAmountDialog
          title={t('Ajustar saldo')}
          currentLabel={t('Saldo efetivado:')}
          inputLabel={t('Saldo correto da conta')}
          current={current}
          allowNegative
          onClose={() => setCurrent(null)}
          onConfirm={balance => void adjust(balance)}
        />
      )}
    </>
  );
}
