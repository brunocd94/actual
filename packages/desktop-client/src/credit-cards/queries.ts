import { send } from '@actual-app/core/platform/client/connection';
import type {
  CreditCardEntity,
  CreditCardInvoice,
} from '@actual-app/core/types/models';
import { queryOptions, useQuery } from '@tanstack/react-query';

export const creditCardQueries = {
  all: () => ['credit-cards'],
  list: () =>
    queryOptions<CreditCardEntity[]>({
      queryKey: creditCardQueries.all(),
      queryFn: () => send('credit-cards-get'),
      throwOnError: true,
    }),
};

export const creditCardInvoiceQueries = {
  all: () => ['credit-card-invoices'],
  list: () =>
    queryOptions<CreditCardInvoice[]>({
      queryKey: creditCardInvoiceQueries.all(),
      queryFn: () => send('credit-card-invoices-get'),
      throwOnError: true,
    }),
};

export function useCreditCards() {
  return useQuery(creditCardQueries.list());
}

export function useCreditCardInvoices() {
  return useQuery(creditCardInvoiceQueries.list());
}
