import { t } from 'i18next';

import type { Notification } from '#notifications/notificationsSlice';

export type Failure = {
  // What should have happened.
  expected: string;
  // What happened instead. By default, nothing was changed.
  actual?: string;
  error?: unknown;
};

function getDetail(error: unknown): string {
  if (typeof error === 'string') {
    return error;
  }
  if (!error || typeof error !== 'object') {
    return '';
  }
  for (const key of ['message', 'reason', 'type', 'code'] as const) {
    const value: unknown = Reflect.get(error, key);
    if (typeof value === 'string' && value) {
      return value;
    }
  }
  return '';
}

// Says why something failed in words the user can act on.
export function describeCause(error: unknown): string {
  if (error === undefined) {
    return '';
  }
  const detail = getDetail(error);
  if (/quota|disk (is )?full|SQLITE_FULL|no space/i.test(detail)) {
    return t('Falta espaço livre no aparelho.');
  }
  if (/failed to fetch|network|offline|ERR_INTERNET/i.test(detail)) {
    return t('Sem conexão com a internet.');
  }
  if (/\b40[13]\b|unauthorized|forbidden|access.denied/i.test(detail)) {
    return t('O Google não autorizou o acesso.');
  }
  return detail
    ? t('Motivo informado: {{detail}}', {
        detail,
        interpolation: { escapeValue: false },
      })
    : t('O motivo não foi informado.');
}

// What was expected next to what actually happened.
export function formatFailure({ expected, actual, error }: Failure): string {
  const happened = [actual ?? t('Nada foi alterado.'), describeCause(error)]
    .filter(Boolean)
    .join(' ');
  return [
    `${t('Esperado')}: ${expected}`,
    `${t('Aconteceu')}: ${happened}`,
  ].join('\n\n');
}

export function getErrorNotification({
  title,
  id,
  ...failure
}: Failure & { title: string; id?: string }) {
  return {
    id,
    type: 'error',
    title,
    message: formatFailure(failure),
    // Stays until it is read and closed.
    sticky: true,
  } satisfies Notification;
}
