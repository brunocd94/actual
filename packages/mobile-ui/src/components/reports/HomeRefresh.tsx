import type { ReactElement } from 'react';

import { send } from '@myfinances/core/platform/client/connection';
import { useQueryClient } from '@tanstack/react-query';
import { t } from 'i18next';

import { PullToRefresh } from '#components/mobile/PullToRefresh';
import { useQuickStatus } from '#hooks/useQuickStatus';

// Pulling the home screen down posts what is due and reads every number again.
export function HomeRefresh({
  onRefreshed,
  children,
}: {
  onRefreshed: () => void;
  children: ReactElement;
}) {
  const queryClient = useQueryClient();
  const { showSuccess, showError } = useQuickStatus();

  async function refresh() {
    try {
      await send('schedule/force-run-service');
      await queryClient.invalidateQueries();
      onRefreshed();
      showSuccess(t('Valores atualizados'));
    } catch (error) {
      console.error('Unable to refresh the home screen:', error);
      showError(t('Não foi possível atualizar'), {
        expected: t('os valores serem recalculados.'),
        actual: t('A tela mostra os valores anteriores.'),
        error,
      });
    }
  }

  return <PullToRefresh onRefresh={refresh}>{children}</PullToRefresh>;
}
