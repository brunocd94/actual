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
  list: (asOf?: string, includeEmpty = false) =>
    queryOptions<CreditCardInvoice[]>({
      queryKey: asOf
        ? [...creditCardInvoiceQueries.all(), asOf, includeEmpty]
        : creditCardInvoiceQueries.all(),
      queryFn: () =>
        asOf
          ? send('credit-card-invoices-get', { asOf, includeEmpty })
          : send('credit-card-invoices-get'),
      throwOnError: true,
    }),
};

export function useCreditCards() {
  return useQuery(creditCardQueries.list());
}

export function useCreditCardInvoices(asOf?: string, includeEmpty = false) {
  return useQuery(creditCardInvoiceQueries.list(asOf, includeEmpty));
}
