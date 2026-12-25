import * as monthUtils from '@myfinances/core/shared/months';
import type {
  AccountEntity,
  CategoryEntity,
  CreditCardEntity,
  CreditCardInvoice,
  PayeeEntity,
  ScheduleEntity,
  TransactionEntity,
} from '@myfinances/core/types/models';
import { t } from 'i18next';

export type FindingGroup = 'totals' | 'duplicates' | 'transfers' | 'other';

export type Severity = 'high' | 'medium' | 'low';

export type Finding = {
  // Stable for the same problem, so a dismissed finding stays dismissed.
  id: string;
  group: FindingGroup;
  severity: Severity;
  title: string;
  description: string;
  transactionIds: string[];
  accountId?: string;
};

export type DiagnosticsData = {
  // Every row, split parents and children included.
  transactions: readonly TransactionEntity[];
  accounts: readonly AccountEntity[];
  payees: readonly PayeeEntity[];
  categories: readonly CategoryEntity[];
  schedules: readonly ScheduleEntity[];
  cards: readonly CreditCardEntity[];
  invoices: readonly CreditCardInvoice[];
  today: string;
  formatAmount: (amount: number) => string;
  formatDate: (date: string) => string;
};

const DUPLICATE_DAYS = 3;
const SEVERITY_ORDER: Record<Severity, number> = {
  high: 0,
  medium: 1,
  low: 2,
};

export function getAccountBalances(
  transactions: readonly TransactionEntity[],
  today: string,
) {
  const balances = new Map<string, number>();
  for (const transaction of transactions) {
    if (!transaction.is_child && transaction.date <= today) {
      balances.set(
        transaction.account,
        (balances.get(transaction.account) ?? 0) + transaction.amount,
      );
    }
  }
  return balances;
}

function daysBetween(left: string, right: string) {
  return Math.abs(Date.parse(left) - Date.parse(right)) / 86_400_000;
}

function normalize(text: string | null | undefined) {
  return (text ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

// Share of letter pairs two texts have in common, from 0 to 1.
export function textSimilarity(left: string, right: string) {
  const a = normalize(left);
  const b = normalize(right);
  if (a === b) {
    return 1;
  }
  if (a.length < 2 || b.length < 2) {
    return 0;
  }
  const pairs = new Map<string, number>();
  for (let index = 0; index < a.length - 1; index++) {
    const pair = a.slice(index, index + 2);
    pairs.set(pair, (pairs.get(pair) ?? 0) + 1);
  }
  let shared = 0;
  for (let index = 0; index < b.length - 1; index++) {
    const pair = b.slice(index, index + 2);
    const left = pairs.get(pair) ?? 0;
    if (left > 0) {
      shared++;
      pairs.set(pair, left - 1);
    }
  }
  return (2 * shared) / (a.length + b.length - 2);
}

function median(values: number[]) {
  const sorted = [...values].sort((left, right) => left - right);
  return sorted[Math.floor(sorted.length / 2)] ?? 0;
}

function groupBy<T>(items: readonly T[], key: (item: T) => string) {
  const groups = new Map<string, T[]>();
  for (const item of items) {
    const group = groups.get(key(item));
    if (group) {
      group.push(item);
    } else {
      groups.set(key(item), [item]);
    }
  }
  return groups;
}

export function findInconsistencies({
  transactions,
  accounts,
  payees,
  categories,
  schedules,
  cards,
  invoices,
  today,
  formatAmount,
  formatDate,
}: DiagnosticsData): Finding[] {
  const findings: Finding[] = [];
  const accountById = new Map(accounts.map(account => [account.id, account]));
  const payeeById = new Map(payees.map(payee => [payee.id, payee]));
  const categoryById = new Map(
    categories.map(category => [category.id, category]),
  );
  const byId = new Map(transactions.map(item => [item.id, item]));
  const cardByAccount = new Map(
    cards
      .filter(card => !card.tombstone && card.card_account_id)
      .map(card => [card.card_account_id as string, card]),
  );
  const balances = getAccountBalances(transactions, today);

  const accountName = (id: string) => accountById.get(id)?.name ?? '?';
  const payeeName = (item: TransactionEntity) =>
    (item.payee ? payeeById.get(item.payee)?.name : null) ?? '';
  const describe = (item: TransactionEntity) =>
    [
      formatDate(item.date),
      accountName(item.account),
      payeeName(item) || item.notes,
      formatAmount(item.amount),
    ]
      .filter(Boolean)
      .join(' · ');
  const isTransfer = (item: TransactionEntity) =>
    item.transfer_id != null ||
    (item.payee != null && payeeById.get(item.payee)?.transfer_acct != null);

  function add(finding: Omit<Finding, 'transactionIds'> & { ids?: string[] }) {
    const { ids = [], ...rest } = finding;
    findings.push({ ...rest, transactionIds: ids });
  }

  // Totals and balances
  const children = groupBy(
    transactions.filter(item => item.is_child && item.parent_id),
    item => item.parent_id as string,
  );
  for (const parent of transactions.filter(item => item.is_parent)) {
    const parts = children.get(parent.id) ?? [];
    const sum = parts.reduce((total, item) => total + item.amount, 0);
    if (parts.length === 0 || sum !== parent.amount) {
      add({
        id: `split:${parent.id}`,
        group: 'totals',
        severity: 'high',
        title: t('Divisão não bate com o total'),
        description: t('{{transaction}} · as partes somam {{sum}}', {
          transaction: describe(parent),
          sum: formatAmount(sum),
        }),
        ids: [parent.id],
      });
    }
  }

  for (const account of accounts) {
    const balance = balances.get(account.id) ?? 0;
    const card = cardByAccount.get(account.id);
    const base = { accountId: account.id, group: 'totals' as const };
    // Only confirmed purchases take up a card limit.
    const used = card
      ? -transactions
          .filter(
            item =>
              item.account === account.id &&
              !item.is_child &&
              item.cleared !== false,
          )
          .reduce((sum, item) => sum + item.amount, 0)
      : 0;

    if (account.closed && balance !== 0) {
      add({
        ...base,
        id: `closed:${account.id}`,
        severity: 'high',
        title: t('Conta encerrada com saldo'),
        description: `${account.name} · ${formatAmount(balance)}`,
      });
    } else if (card && balance > 0) {
      add({
        ...base,
        id: `card-credit:${account.id}`,
        severity: 'low',
        title: t('Cartão com crédito sobrando'),
        description: t('{{name}} · pago {{amount}} além das compras', {
          name: card.name,
          amount: formatAmount(balance),
        }),
      });
    } else if (card && card.limit_amount > 0 && used > card.limit_amount) {
      add({
        ...base,
        id: `card-limit:${account.id}`,
        severity: 'medium',
        title: t('Limite do cartão ultrapassado'),
        description: t('{{name}} · usado {{used}} de {{limit}}', {
          name: card.name,
          used: formatAmount(used),
          limit: formatAmount(card.limit_amount),
        }),
      });
    } else if (!card && !account.offbudget && !account.closed && balance < 0) {
      add({
        ...base,
        id: `negative:${account.id}`,
        severity: 'medium',
        title: t('Conta com saldo negativo'),
        description: `${account.name} · ${formatAmount(balance)}`,
      });
    }

    if (
      account.account_sync_source &&
      account.balance_current != null &&
      account.balance_current !== balance
    ) {
      add({
        ...base,
        id: `bank:${account.id}:${account.balance_current - balance}`,
        severity: 'high',
        title: t('Saldo diferente do banco'),
        description: t('{{name}} · banco {{bank}}, app {{app}}', {
          name: account.name,
          bank: formatAmount(account.balance_current),
          app: formatAmount(balance),
        }),
      });
    }

    const own = transactions.filter(
      item => item.account === account.id && !item.is_child,
    );
    const starting = own.filter(item => item.starting_balance_flag);
    if (starting.length > 1) {
      add({
        ...base,
        id: `starting:${account.id}`,
        severity: 'high',
        title: t('Mais de um saldo inicial'),
        description: account.name,
        ids: starting.map(item => item.id),
      });
    } else if (starting.length === 1) {
      const earlier = own.filter(item => item.date < starting[0].date);
      if (earlier.length > 0) {
        add({
          ...base,
          id: `before-starting:${account.id}`,
          severity: 'medium',
          title: t('Lançamentos anteriores ao saldo inicial'),
          description: t(
            '{{name}} · {{count}} antes de {{date}}: podem estar contados duas vezes',
            {
              name: account.name,
              count: earlier.length,
              date: formatDate(starting[0].date),
            },
          ),
          ids: earlier.map(item => item.id),
        });
      }
    }
  }

  for (const invoice of invoices) {
    const card = cards.find(item => item.id === invoice.card_id);
    if (card && invoice.remaining_amount > 0 && invoice.due_date < today) {
      add({
        id: `overdue:${invoice.id}`,
        group: 'totals',
        severity: 'high',
        title: t('Fatura vencida em aberto'),
        description: t('{{name}} · venceu em {{date}}, faltam {{amount}}', {
          name: card.name,
          date: formatDate(invoice.due_date),
          amount: formatAmount(invoice.remaining_amount),
        }),
        accountId: card.card_account_id ?? undefined,
      });
    }
  }

  // Transfers
  const seenPairs = new Set<string>();
  for (const item of transactions) {
    if (item.is_parent) {
      continue;
    }
    const target = item.payee
      ? payeeById.get(item.payee)?.transfer_acct
      : undefined;
    if (!item.transfer_id) {
      if (target) {
        add({
          id: `unlinked:${item.id}`,
          group: 'transfers',
          severity: 'high',
          title: t('Transferência sem a outra ponta'),
          description: describe(item),
          ids: [item.id],
        });
      }
      continue;
    }
    const other = byId.get(item.transfer_id);
    if (!other || other.transfer_id !== item.id) {
      add({
        id: `broken:${item.id}`,
        group: 'transfers',
        severity: 'high',
        title: t('Transferência sem a outra ponta'),
        description: describe(item),
        ids: [item.id],
      });
      continue;
    }
    const pair = [item.id, other.id].sort().join(':');
    if (seenPairs.has(pair)) {
      continue;
    }
    seenPairs.add(pair);
    const problem =
      other.amount !== -item.amount
        ? t('Transferência com valores diferentes')
        : other.account === item.account
          ? t('Transferência para a própria conta')
          : daysBetween(item.date, other.date) > 7
            ? t('Transferência com datas muito distantes')
            : null;
    if (problem) {
      add({
        id: `transfer:${pair}`,
        group: 'transfers',
        severity: 'high',
        title: problem,
        description: `${describe(item)} ↔ ${describe(other)}`,
        ids: [item.id, other.id],
      });
    }
  }

  const regular = transactions.filter(
    item =>
      !item.is_child &&
      !item.starting_balance_flag &&
      item.amount !== 0 &&
      !isTransfer(item),
  );

  // Money that left one account and reached another without being linked.
  const loose = regular.filter(item => !item.category && !item.is_parent);
  const matched = new Set<string>();
  for (const out of loose.filter(item => item.amount < 0)) {
    const into = loose.find(
      item =>
        !matched.has(item.id) &&
        item.amount === -out.amount &&
        item.account !== out.account &&
        daysBetween(item.date, out.date) <= 1,
    );
    if (into) {
      matched.add(into.id);
      add({
        id: `maybe-transfer:${out.id}:${into.id}`,
        group: 'transfers',
        severity: 'low',
        title: t('Parece uma transferência não vinculada'),
        description: `${describe(out)} ↔ ${describe(into)}`,
        ids: [out.id, into.id],
      });
    }
  }

  // Duplicates
  function looksAlike(left: TransactionEntity, right: TransactionEntity) {
    if (left.imported_id && right.imported_id) {
      // Both came from a bank file, which tells them apart.
      return left.imported_id === right.imported_id;
    }
    const samePayee =
      !left.payee ||
      !right.payee ||
      left.payee === right.payee ||
      textSimilarity(payeeName(left), payeeName(right)) >= 0.7;
    const sameNotes =
      !left.notes ||
      !right.notes ||
      textSimilarity(left.notes, right.notes) >= 0.6;
    return samePayee && sameNotes;
  }

  for (const group of groupBy(
    regular,
    item => `${item.account}|${item.amount}`,
  ).values()) {
    const sorted = [...group].sort((left, right) =>
      left.date.localeCompare(right.date),
    );
    const clusters: TransactionEntity[][] = [];
    for (const item of sorted) {
      const cluster = clusters.find(members =>
        members.some(
          member =>
            daysBetween(member.date, item.date) <= DUPLICATE_DAYS &&
            looksAlike(member, item),
        ),
      );
      if (cluster) {
        cluster.push(item);
      } else {
        clusters.push([item]);
      }
    }
    for (const cluster of clusters.filter(members => members.length > 1)) {
      const [first] = cluster;
      const identical = cluster.every(
        item =>
          item.date === first.date &&
          item.payee === first.payee &&
          normalize(item.notes) === normalize(first.notes),
      );
      add({
        id: `duplicate:${cluster
          .map(item => item.id)
          .sort()
          .join(':')}`,
        group: 'duplicates',
        severity: identical ? 'high' : 'medium',
        title: identical
          ? t('Lançamentos duplicados')
          : t('Lançamentos muito parecidos'),
        description: cluster.map(describe).join('\n'),
        ids: cluster.map(item => item.id),
      });
    }
  }

  // The same purchase entered in two accounts.
  // Entries typed on the phone have a description and no payee.
  const who = (item: TransactionEntity) => item.payee || normalize(item.notes);
  for (const group of groupBy(
    regular.filter(who),
    item => `${item.date}|${item.amount}|${who(item)}`,
  ).values()) {
    if (new Set(group.map(item => item.account)).size > 1) {
      add({
        id: `two-accounts:${group
          .map(item => item.id)
          .sort()
          .join(':')}`,
        group: 'duplicates',
        severity: 'low',
        title: t('Mesmo lançamento em contas diferentes'),
        description: group.map(describe).join('\n'),
        ids: group.map(item => item.id),
      });
    }
  }

  // Everything else
  // Compared with the same payee or, without one, the same category.
  const kind = (item: TransactionEntity) => item.payee || item.category || '';
  const byKind = groupBy(
    regular.filter(item => item.amount < 0 && kind(item)),
    kind,
  );
  for (const item of regular.filter(entry => entry.amount < 0)) {
    const others = (byKind.get(kind(item)) ?? [])
      .filter(entry => entry.id !== item.id)
      .map(entry => -entry.amount);
    const usual = others.length >= 3 ? median(others) : 0;
    if (usual > 0 && -item.amount >= 10_000 && -item.amount > usual * 4) {
      add({
        id: `unusual:${item.id}`,
        group: 'other',
        severity: 'medium',
        title: t('Valor fora do padrão'),
        description: t('{{transaction}} · o usual é {{usual}}', {
          transaction: describe(item),
          usual: formatAmount(-usual),
        }),
        ids: [item.id],
      });
    }
  }

  const farFuture = monthUtils.addMonths(today, 13);
  for (const item of transactions) {
    if (item.is_child) {
      continue;
    }
    const base = { group: 'other' as const, ids: [item.id] };
    if (!accountById.has(item.account)) {
      add({
        ...base,
        id: `account:${item.id}`,
        severity: 'high',
        title: t('Lançamento sem conta'),
        description: describe(item),
      });
    }
    if (item.date.slice(0, 7) > farFuture.slice(0, 7) || item.date < '2000') {
      add({
        ...base,
        id: `date:${item.id}`,
        severity: 'medium',
        title: t('Data suspeita'),
        description: describe(item),
      });
    }
  }

  // One notice per account: these tend to come in numbers.
  const empty = transactions.filter(
    item => !item.is_child && !item.is_parent && item.amount === 0,
  );
  for (const [accountId, items] of groupBy(empty, item => item.account)) {
    add({
      id: `zero:${accountId}:${items.length}`,
      group: 'other',
      severity: 'low',
      title: t('Lançamentos com valor zero'),
      description: `${accountName(accountId)} · ${items.length}`,
      ids: items.map(item => item.id),
    });
  }

  for (const item of transactions) {
    const account = accountById.get(item.account);
    if (item.is_parent || item.starting_balance_flag || !account) {
      continue;
    }
    if (account.offbudget) {
      continue;
    }
    const other = item.transfer_id ? byId.get(item.transfer_id) : undefined;
    // Moving money between budget accounts is not spending.
    const needsCategory = isTransfer(item)
      ? Boolean(other && accountById.get(other.account)?.offbudget)
      : true;
    if (needsCategory && !item.category && item.amount !== 0) {
      add({
        id: `uncategorized:${item.id}`,
        group: 'other',
        severity: 'low',
        title: t('Sem categoria'),
        description: describe(item),
        ids: [item.id],
      });
    } else if (
      item.amount < 0 &&
      item.category &&
      categoryById.get(item.category)?.is_income
    ) {
      add({
        id: `income-category:${item.id}`,
        group: 'other',
        severity: 'low',
        title: t('Despesa em categoria de receita'),
        description: describe(item),
        ids: [item.id],
      });
    }
  }

  for (const schedule of schedules) {
    if (schedule.completed) {
      continue;
    }
    const closed = accountById.get(schedule._account ?? '')?.closed;
    if (!schedule.next_date || closed) {
      add({
        id: `schedule:${schedule.id}`,
        group: 'other',
        severity: 'medium',
        title: closed
          ? t('Agendamento em conta encerrada')
          : t('Agendamento sem próxima data'),
        description: schedule.name || t('Unnamed schedule'),
      });
    }
  }

  return findings.sort(
    (left, right) =>
      SEVERITY_ORDER[left.severity] - SEVERITY_ORDER[right.severity],
  );
}
