import { useMemo } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import { useParams, useSearchParams } from 'react-router';

import { Text } from '@myfinances/components/text';
import { theme } from '@myfinances/components/theme';
import { View } from '@myfinances/components/view';
import { q } from '@myfinances/core/shared/query';

import { MobileBackButton } from '#components/mobile/MobileBackButton';
import { MobilePageHeader, Page } from '#components/Page';
import { useNavigate } from '#hooks/useNavigate';
import { usePayees } from '#hooks/usePayees';
import { useSchedules } from '#hooks/useSchedules';
import { getFixedEntryType } from '#util/fixedEntries';
import type { FixedEntryType } from '#util/fixedEntries';

import { FixedEntryForm } from './FixedEntryForm';

export function FixedEntryEditPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const adding = !id || id === 'new';

  const schedulesQuery = useMemo(() => q('schedules').select('*'), []);
  const { schedules, isLoading } = useSchedules({ query: schedulesQuery });
  const { data: payees = [], isPending: payeesPending } = usePayees();

  const schedule = adding ? undefined : schedules.find(item => item.id === id);
  const typeParam = searchParams.get('type');
  const type: FixedEntryType = schedule
    ? getFixedEntryType(schedule, payees)
    : typeParam === 'income' || typeParam === 'transfer'
      ? typeParam
      : 'expense';

  const isWaiting = !adding && (isLoading || payeesPending);

  return (
    <Page
      header={
        <MobilePageHeader
          title={
            adding ? t('Novo lançamento fixo') : t('Editar lançamento fixo')
          }
          leftContent={<MobileBackButton onPress={() => navigate(-1)} />}
        />
      }
      padding={0}
    >
      {isWaiting || (!adding && !schedule) ? (
        <View style={{ padding: 24, alignItems: 'center' }}>
          <Text style={{ color: theme.pageTextSubdued }}>
            {isWaiting ? (
              <Trans>Loading...</Trans>
            ) : (
              <Trans>Lançamento não encontrado</Trans>
            )}
          </Text>
        </View>
      ) : (
        <FixedEntryForm
          key={schedule?.id ?? 'new'}
          schedule={schedule}
          initialType={type}
          initialAccountId={searchParams.get('account') ?? ''}
        />
      )}
    </Page>
  );
}
