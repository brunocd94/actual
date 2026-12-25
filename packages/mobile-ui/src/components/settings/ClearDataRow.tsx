import { useState } from 'react';
import { Trans, useTranslation } from 'react-i18next';

import { Button, ButtonWithLoading } from '@myfinances/components/button';
import { Input } from '@myfinances/components/input';
import { Text } from '@myfinances/components/text';
import { theme } from '@myfinances/components/theme';
import { spacing } from '@myfinances/components/tokens';
import { View } from '@myfinances/components/view';

import { formatFailure } from '#util/errorNotification';

import { SettingsRow } from './SettingsRow';

const CONFIRMATION_WORD = 'deletar';

// A destructive action that only runs after the word is typed.
export function ClearDataRow({
  title,
  description,
  onConfirm,
}: {
  title: string;
  description: string;
  onConfirm: () => Promise<void>;
}) {
  const { t } = useTranslation();
  const [isConfirming, setIsConfirming] = useState(false);
  const [typed, setTyped] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  // Phone keyboards capitalize the first letter on their own.
  const isConfirmed = typed.trim().toLowerCase() === CONFIRMATION_WORD;

  function close() {
    setIsConfirming(false);
    setTyped('');
  }

  async function run() {
    setIsLoading(true);
    setError('');
    try {
      await onConfirm();
      close();
    } catch (cause) {
      console.error('Unable to clear data:', cause);
      setError(
        `${t('Não foi possível limpar os dados.')}\n${formatFailure({
          expected: t('os dados serem apagados.'),
          actual: t(
            'A limpeza não terminou. Confira os dados antes de tentar de novo.',
          ),
          error: cause,
        })}`,
      );
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <SettingsRow
      title={title}
      description={description}
      control={
        !isConfirming && (
          <Button
            aria-label={title}
            style={{ color: theme.errorText, minHeight: 44 }}
            onPress={() => {
              setError('');
              setIsConfirming(true);
            }}
          >
            <Trans>Clear</Trans>
          </Button>
        )
      }
    >
      {isConfirming && (
        <View style={{ gap: spacing.md }}>
          <Text>
            <Trans>Para confirmar, escreva deletar</Trans>
          </Text>
          <Input
            aria-label={t('Para confirmar, escreva deletar')}
            autoCapitalize="none"
            autoComplete="off"
            value={typed}
            onChangeValue={setTyped}
          />
          <View
            style={{
              flexDirection: 'row',
              justifyContent: 'flex-end',
              gap: spacing.md,
            }}
          >
            <Button
              style={{ minHeight: 44 }}
              isDisabled={isLoading}
              onPress={close}
            >
              <Trans>Cancel</Trans>
            </Button>
            <ButtonWithLoading
              style={{ minHeight: 44, color: theme.errorText }}
              isDisabled={!isConfirmed || isLoading}
              isLoading={isLoading}
              onPress={run}
            >
              <Trans>Apagar definitivamente</Trans>
            </ButtonWithLoading>
          </View>
        </View>
      )}
      {error && (
        <Text
          role="alert"
          style={{ color: theme.errorText, whiteSpace: 'pre-line' }}
        >
          {error}
        </Text>
      )}
    </SettingsRow>
  );
}
