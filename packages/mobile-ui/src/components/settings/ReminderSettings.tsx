import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Text } from '@myfinances/components/text';
import { theme } from '@myfinances/components/theme';
import type { ReminderCategory } from '@myfinances/core/types/prefs';

import { ToggleField } from '#components/mobile/MobileForms';
import { MobileSelect } from '#components/mobile/picker/MobileSelect';
import { useLocalPref } from '#hooks/useLocalPref';
import { requestReminderPermission } from '#util/reminderDevice';
import { DEFAULT_REMINDER_SETTINGS } from '#util/reminders';

import { SettingsGroup } from './SettingsGroup';
import { SettingsRow } from './SettingsRow';

const TIMES = Array.from(
  { length: 32 },
  (_, index) =>
    `${String(6 + Math.floor(index / 2)).padStart(2, '0')}:${index % 2 ? '30' : '00'}`,
);

// Sets the field apart from the card it sits in.
const fieldStyle = { border: `1px solid ${theme.tableBorder}` };

export function ReminderSettings() {
  const { t } = useTranslation();
  const [settings = DEFAULT_REMINDER_SETTINGS, setSettings] = useLocalPref(
    'ui.reminderSettings',
  );
  const [isDenied, setIsDenied] = useState(false);

  async function toggle(isOn: boolean) {
    const isAllowed = !isOn || (await requestReminderPermission());
    setIsDenied(!isAllowed);
    setSettings({ ...settings, enabled: isOn && isAllowed });
  }

  const categories: { id: ReminderCategory; title: string; when: string }[] = [
    {
      id: 'bills',
      title: t('Contas a vencer'),
      when: t('Na véspera e no dia.'),
    },
    {
      id: 'invoices',
      title: t('Faturas de cartão'),
      when: t('3 dias antes e no dia do vencimento.'),
    },
    {
      id: 'closing',
      title: t('Fechamento da fatura'),
      when: t('No dia do fechamento.'),
    },
    {
      id: 'limit',
      title: t('Limite do cartão'),
      when: t('Quando passar de 90% do limite.'),
    },
    {
      id: 'overdue',
      title: t('Vencidos'),
      when: t('Todo dia, enquanto houver atraso.'),
    },
    {
      id: 'income',
      title: t('Receitas esperadas'),
      when: t('No dia, para confirmar o recebimento.'),
    },
  ];
  const weekdays = [
    t('Domingo'),
    t('Segunda-feira'),
    t('Terça-feira'),
    t('Quarta-feira'),
    t('Quinta-feira'),
    t('Sexta-feira'),
    t('Sábado'),
  ];

  return (
    <>
      <SettingsGroup title={t('Avisos')}>
        <SettingsRow
          title={t('Receber notificações')}
          control={
            <ToggleField
              id="reminders-enabled"
              isOn={settings.enabled}
              onToggle={isOn => void toggle(isOn)}
            />
          }
        >
          {isDenied && (
            <Text style={{ color: theme.errorText }}>
              {t(
                'Era esperada a permissão para notificar, mas o Android a recusou. Libere em Ajustes do Android > Apps > MyFinances > Notificações.',
              )}
            </Text>
          )}
        </SettingsRow>
        {settings.enabled && (
          <SettingsRow title={t('Frequência')}>
            <MobileSelect
              style={fieldStyle}
              label={t('Frequência')}
              value={settings.frequency}
              onChange={value =>
                setSettings({
                  ...settings,
                  frequency: value === 'weekly' ? 'weekly' : 'daily',
                })
              }
              groups={[
                {
                  options: [
                    { value: 'daily', label: t('Diárias') },
                    { value: 'weekly', label: t('Resumo semanal') },
                  ],
                },
              ]}
            />
          </SettingsRow>
        )}
        {settings.enabled && settings.frequency === 'weekly' && (
          <SettingsRow title={t('Dia da semana')}>
            <MobileSelect
              style={fieldStyle}
              label={t('Dia da semana')}
              value={String(settings.weekday)}
              onChange={value =>
                setSettings({ ...settings, weekday: Number(value) })
              }
              groups={[
                {
                  options: weekdays.map((label, index) => ({
                    value: String(index),
                    label,
                  })),
                },
              ]}
            />
          </SettingsRow>
        )}
        {settings.enabled && (
          <SettingsRow title={t('Horário')}>
            <MobileSelect
              style={fieldStyle}
              label={t('Horário')}
              value={settings.time}
              onChange={time => setSettings({ ...settings, time })}
              groups={[
                { options: TIMES.map(time => ({ value: time, label: time })) },
              ]}
            />
          </SettingsRow>
        )}
      </SettingsGroup>
      {settings.enabled && settings.frequency === 'daily' && (
        <SettingsGroup title={t('O que avisar')}>
          {categories.map(category => (
            <SettingsRow
              key={category.id}
              title={category.title}
              description={category.when}
              control={
                <ToggleField
                  id={`reminders-${category.id}`}
                  isOn={settings.categories[category.id]}
                  onToggle={isOn =>
                    setSettings({
                      ...settings,
                      categories: {
                        ...settings.categories,
                        [category.id]: isOn,
                      },
                    })
                  }
                />
              }
            />
          ))}
        </SettingsGroup>
      )}
    </>
  );
}
