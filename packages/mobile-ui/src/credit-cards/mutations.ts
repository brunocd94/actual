import { send } from '@myfinances/core/platform/client/connection';
import type { CreditCardEntity } from '@myfinances/core/types/models';
import { useMutation, useQueryClient } from '@tanstack/react-query';

import { accountQueries } from '#accounts';

import { creditCardInvoiceQueries, creditCardQueries } from './queries';

export type SaveCreditCardPayload = {
  id?: CreditCardEntity['id'];
  name: string;
  institution?: string | null;
  accountId: NonNullable<CreditCardEntity['account_id']>;
  limitAmount: number;
  closingDay: number;
  dueDay: number;
  brand?: string | null;
  color?: string | null;
};

function useInvalidateCreditCards() {
  const queryClient = useQueryClient();

  return async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: creditCardQueries.all() }),
      queryClient.invalidateQueries({
        queryKey: creditCardInvoiceQueries.all(),
      }),
      queryClient.invalidateQueries({ queryKey: accountQueries.lists() }),
    ]);
  };
}

export function useAdjustInvoiceMutation() {
  const invalidate = useInvalidateCreditCards();

  return useMutation({
    mutationFn: async (adjustment: {
      cardId: CreditCardEntity['id'];
      closingDate: string;
      amount: number;
    }) => send('credit-card-invoice-adjust', adjustment),
    onSuccess: invalidate,
  });
}

export function useSaveCreditCardMutation() {
  const invalidate = useInvalidateCreditCards();

  return useMutation({
    mutationFn: async (card: SaveCreditCardPayload) => {
      if (card.id) {
        const { id, ...updates } = card;
        await send('credit-card-update', { id, ...updates });
        return id;
      }

      const { id: _id, ...newCard } = card;
      return send('credit-card-create', newCard);
    },
    onSuccess: invalidate,
  });
}

export function useDeleteCreditCardMutation() {
  const invalidate = useInvalidateCreditCards();

  return useMutation({
    mutationFn: async ({ id }: Pick<CreditCardEntity, 'id'>) =>
      send('credit-card-delete', { id }),
    onSuccess: invalidate,
  });
}
