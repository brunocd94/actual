import { send } from '@myfinances/core/platform/client/connection';
import type { Query } from '@myfinances/core/shared/query';

export async function aqlQuery(query: Query) {
  return send('query', query.serialize());
}
