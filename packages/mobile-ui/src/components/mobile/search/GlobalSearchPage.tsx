import { useEffect, useMemo, useState } from 'react';
import { Trans, useTranslation } from 'react-i18next';

import { Button } from '@actual-app/components/button';
import { Text } from '@actual-app/components/text';
import { theme } from '@actual-app/components/theme';
import { View } from '@actual-app/components/view';
import { getNormalisedString } from '@actual-app/core/shared/normalisation';
import { q } from '@actual-app/core/shared/query';
import type { TransactionEntity } from '@actual-app/core/types/models';

import { Search } from '#components/common/Search';
import { MobileBackButton } from '#components/mobile/MobileBackButton';
import { MobilePageHeader, Page } from '#components/Page';
import { useCreditCards } from '#credit-cards';
import { useAccounts } from '#hooks/useAccounts';
import { useCategories } from '#hooks/useCategories';
import { useNavigate } from '#hooks/useNavigate';
import { useSchedules } from '#hooks/useSchedules';
import { aqlQuery } from '#queries/aqlQuery';

export function GlobalSearchPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [queryText, setQueryText] = useState('');
  const [transactions, setTransactions] = useState<TransactionEntity[]>([]);
  const { data: accounts = [] } = useAccounts();
  const { data: cards = [] } = useCreditCards();
  const { data: categoriesData } = useCategories();
  const categories = categoriesData?.list ?? [];
  const schedulesQuery = useMemo(() => q('schedules').select('*'), []);
  const { schedules } = useSchedules({ query: schedulesQuery });

  useEffect(() => {
    let cancelled = false;
    void aqlQuery(q('transactions').select('*')).then(result => {
      if (!cancelled) {
        setTransactions((result.data as TransactionEntity[]) ?? []);
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const term = getNormalisedString(queryText.trim());
  const matchedTransactions = term
    ? transactions
        .filter(transaction =>
          getNormalisedString(transaction.notes ?? '').includes(term),
        )
        .slice(0, 20)
    : [];
  const matchedAccounts = term
    ? accounts.filter(account =>
        getNormalisedString(account.name).includes(term),
      )
    : [];
  const matchedCards = term
    ? cards.filter(card => getNormalisedString(card.name).includes(term))
    : [];
  const matchedCategories = term
    ? categories.filter(category =>
        getNormalisedString(category.name).includes(term),
      )
    : [];
  const matchedSchedules = term
    ? schedules
        .filter(schedule =>
          getNormalisedString(schedule.name ?? '').includes(term),
        )
        .slice(0, 20)
    : [];

  return (
    <Page
      header={
        <MobilePageHeader
          title={t('Pesquisar')}
          leftContent={<MobileBackButton onPress={() => navigate(-1)} />}
        />
      }
      padding={0}
    >
      <View style={{ flex: 1, gap: 10, padding: 12 }}>
        <Search
          placeholder={t('Pesquisar tudo')}
          value={queryText}
          onChange={setQueryText}
          width="100%"
        />

        {!term && (
          <Text style={{ color: theme.pageTextSubdued, textAlign: 'center' }}>
            <Trans>Digite para pesquisar lançamentos e dados financeiros</Trans>
          </Text>
        )}

        {matchedAccounts.map(account => (
          <SearchResult
            key={account.id}
            title={account.name}
            subtitle={t('Conta')}
            onPress={() => void navigate(`/accounts/${account.id}`)}
          />
        ))}
        {matchedCards.map(card => (
          <SearchResult
            key={card.id}
            title={card.name}
            subtitle={t('Cartão')}
            onPress={() => {
              if (card.card_account_id) {
                void navigate(`/accounts/${card.card_account_id}`);
              }
            }}
          />
        ))}
        {matchedCategories.map(category => (
          <SearchResult
            key={category.id}
            title={category.name}
            subtitle={t('Categoria')}
            onPress={() => void navigate(`/categories/${category.id}`)}
          />
        ))}
        {matchedSchedules.map(schedule => (
          <SearchResult
            key={schedule.id}
            title={schedule.name || t('Agendamento')}
            subtitle={t('Agendamento')}
            onPress={() => void navigate(`/schedules/${schedule.id}`)}
          />
        ))}
        {matchedTransactions.map(transaction => (
          <SearchResult
            key={transaction.id}
            title={transaction.notes || t('Lançamento')}
            subtitle={`${transaction.date} · ${transaction.amount / 100}`}
            onPress={() =>
              void navigate(`/accounts/all?transaction=${transaction.id}`)
            }
          />
        ))}
      </View>
    </Page>
  );
}

function SearchResult({
  title,
  subtitle,
  onPress,
}: {
  title: string;
  subtitle: string;
  onPress: () => void;
}) {
  return (
    <Button
      variant="bare"
      onPress={onPress}
      style={{
        flexDirection: 'row',
        minHeight: 58,
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '8px 12px',
        borderWidth: 1,
        borderColor: theme.settingsCardBorder,
        borderRadius: 12,
        backgroundColor: theme.settingsCardBackground,
      }}
    >
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={{ fontWeight: 700 }}>{title}</Text>
        <Text style={{ color: theme.pageTextSubdued, fontSize: 12 }}>
          {subtitle}
        </Text>
      </View>
    </Button>
  );
}
