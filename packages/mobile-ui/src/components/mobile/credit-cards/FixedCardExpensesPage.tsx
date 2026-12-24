import { useTranslation } from 'react-i18next';
import { useParams } from 'react-router';

import { View } from '@actual-app/components/view';

import { FixedEntriesList } from '#components/mobile/fixed/FixedEntriesList';
import { MobileBackButton } from '#components/mobile/MobileBackButton';
import { MOBILE_NAV_HEIGHT } from '#components/mobile/MobileNavTabs';
import { MobilePageHeader, Page } from '#components/Page';
import { useCreditCards } from '#credit-cards';
import { useNavigate } from '#hooks/useNavigate';

export function FixedCardExpensesPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { cardId } = useParams<{ cardId: string }>();
  const { data: cards = [] } = useCreditCards();
  const card = cards.find(item => item.id === cardId);

  return (
    <Page
      header={
        <MobilePageHeader
          title={
            card
              ? t('{{name}} - despesas fixas', { name: card.name })
              : t('Despesas fixas')
          }
          leftContent={<MobileBackButton onPress={() => navigate(-1)} />}
        />
      }
      padding={0}
    >
      <View
        style={{ flexShrink: 0, padding: 12, paddingBottom: MOBILE_NAV_HEIGHT }}
      >
        {card?.card_account_id && (
          <FixedEntriesList type="expense" accountId={card.card_account_id} />
        )}
      </View>
    </Page>
  );
}
