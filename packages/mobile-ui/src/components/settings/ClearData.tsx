import { useTranslation } from 'react-i18next';

import { addNotification } from '#notifications/notificationsSlice';
import { useDispatch } from '#redux';
import { clearLocalData } from '#util/clearLocalData';
import { getErrorNotification } from '#util/errorNotification';
import { deleteGoogleDriveBackups } from '#util/googleDriveBackup';

import { ClearDataRow } from './ClearDataRow';

export function ClearData() {
  const { t } = useTranslation();
  const dispatch = useDispatch();

  return (
    <>
      <ClearDataRow
        title={t('Limpar dados locais')}
        description={t(
          'Apaga todos os orçamentos e preferências deste aparelho. Os backups na nuvem continuam.',
        )}
        onConfirm={async () => {
          try {
            await clearLocalData(dispatch);
          } catch (error) {
            // Closing the budget has already left this screen by now.
            dispatch(
              addNotification({
                notification: getErrorNotification({
                  title: t('Não foi possível limpar os dados.'),
                  expected: t('os dados serem apagados deste aparelho.'),
                  actual: t(
                    'A limpeza não terminou. Confira os dados antes de tentar de novo.',
                  ),
                  error,
                }),
              }),
            );
            throw error;
          }
        }}
      />
      <ClearDataRow
        title={t('Limpar dados na nuvem')}
        description={t(
          'Apaga definitivamente os backups do app no Google Drive e desconecta a conta. Os dados deste aparelho continuam.',
        )}
        onConfirm={async () => {
          await deleteGoogleDriveBackups();
          dispatch(
            addNotification({
              notification: {
                type: 'message',
                message: t('Dados na nuvem apagados'),
              },
            }),
          );
        }}
      />
    </>
  );
}
