import { useMemo } from 'react';
import { Navigate, useParams } from 'react-router';

import * as monthUtils from '@myfinances/core/shared/months';
import { q } from '@myfinances/core/shared/query';

import { LoadingIndicator } from '#components/reports/LoadingIndicator';
import { useCreditCards } from '#credit-cards';
import { useCategories } from '#hooks/useCategories';
import { usePayees } from '#hooks/usePayees';
import { useSchedules } from '#hooks/useSchedules';
import { getConfirmFixedPath } from '#util/confirmFixedPath';

// Opens the entry screen of a fixed entry that is waiting to be confirmed.
export function ConfirmFixedEntryRoute() {
  const { id } = useParams();
  const query = useMemo(() => q('schedules').select('*'), []);
  const { schedules, isLoading } = useSchedules({ query });
  const payees = usePayees();
  const cards = useCreditCards();
  const categories = useCategories();

  if (
    isLoading ||
    payees.isPending ||
    cards.isPending ||
    categories.isPending
  ) {
    return <LoadingIndicator />;
  }

  const schedule = schedules.find(item => item.id === id);
  if (!schedule) {
    return <Navigate to="/fixed" replace />;
  }

  return (
    <Navigate
      replace
      to={getConfirmFixedPath({
        schedule,
        payees: payees.data ?? [],
        categories: categories.data?.list ?? [],
        cards: cards.data ?? [],
        today: monthUtils.currentDay(),
      })}
    />
  );
}
