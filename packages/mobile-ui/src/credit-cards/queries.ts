import { send } from '@myfinances/core/platform/client/connection';
import type {
  CreditCardEntity,
  CreditCardInvoice,
} from '@myfinances/core/types/models';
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

// Under the invoices' key, so whatever refreshes them refreshes this too.
export function useCreditCardUsedLimits() {
  return useQuery(
    queryOptions<Record<CreditCardEntity['id'], number>>({
      queryKey: [...creditCardInvoiceQueries.all(), 'used-limits'],
      queryFn: () => send('credit-card-used-limits-get'),
      throwOnError: true,
    }),
  );
}

export function useCreditCards() {
  return useQuery(creditCardQueries.list());
}

export function useCreditCardInvoices(asOf?: string, includeEmpty = false) {
  return useQuery(creditCardInvoiceQueries.list(asOf, includeEmpty));
}
