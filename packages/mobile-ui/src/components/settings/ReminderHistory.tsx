import { Trans, useTranslation } from 'react-i18next';

import { Button } from '@myfinances/components/button';
import { Text } from '@myfinances/components/text';
import { theme } from '@myfinances/components/theme';
import { spacing } from '@myfinances/components/tokens';
import { View } from '@myfinances/components/view';
import * as monthUtils from '@myfinances/core/shared/months';

import { useDateFormat } from '#hooks/useDateFormat';
import { useLocalPref } from '#hooks/useLocalPref';
import { useNavigate } from '#hooks/useNavigate';

import { SettingsGroup } from './SettingsGroup';

// The latest notifications sent, newest first.
export function ReminderHistory() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const dateFormat = useDateFormat() || 'MM/dd/yyyy';
  const [state] = useLocalPref('ui.reminders');
  const history = state?.history ?? [];

  return (
    <SettingsGroup title={t('Histórico')}>
      {history.length === 0 && (
        <Text
          style={{ padding: spacing.lg, color: theme.settingsCardTextSubdued }}
        >
          <Trans>Nenhuma notificação enviada ainda.</Trans>
        </Text>
      )}
      {history.map(reminder => {
        const sent = new Date(reminder.at);
        return (
          <Button
            key={`${reminder.key}:${reminder.at}`}
            variant="bare"
            data-testid="reminder-history-item"
            onPress={() => void navigate(reminder.path)}
            style={{
              flexShrink: 0,
              justifyContent: 'flex-start',
              textAlign: 'left',
              padding: `${spacing.sm}px ${spacing.lg}px`,
              borderRadius: 0,
            }}
          >
            <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
              <Text style={{ fontWeight: 700 }}>{reminder.title}</Text>
              <Text style={{ whiteSpace: 'normal' }}>{reminder.body}</Text>
              <Text
                style={{ fontSize: 11, color: theme.settingsCardTextSubdued }}
              >
                {monthUtils.format(sent, `${dateFormat} HH:mm`)}
              </Text>
            </View>
          </Button>
        );
      })}
    </SettingsGroup>
  );
}
