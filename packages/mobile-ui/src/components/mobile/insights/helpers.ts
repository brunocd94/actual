import type {
  AccountEntity,
  ScheduleEntity,
  TransactionEntity,
} from '@actual-app/core/types/models';
import { t } from 'i18next';

export type ForecastPoint = {
  days: number;
  balance: number;
};

export function calculateBalanceForecast(
  currentBalance: number,
  scheduledNet: number,
  horizonDays: number,
) {
  if (horizonDays <= 0) {
    return [{ days: 0, balance: currentBalance }];
  }
  const points: ForecastPoint[] = [{ days: 0, balance: currentBalance }];
  for (const days of [7, 30, 90]) {
    if (days <= horizonDays) {
      const ratio = days / horizonDays;
      points.push({
        days,
        balance: currentBalance + Math.round(scheduledNet * ratio),
      });
    }
  }
  return points;
}

export type Inconsistency = {
  id: string;
  severity: 'high' | 'medium' | 'low';
  title: string;
  description: string;
  transactionId?: string;
};

export function findTransactionInconsistencies(
  transactions: readonly TransactionEntity[],
  accounts: readonly AccountEntity[],
  schedules: readonly ScheduleEntity[] = [],
) {
  const findings: Inconsistency[] = [];
  const bySignature = new Map<string, TransactionEntity[]>();

  for (const transaction of transactions) {
    if (
      transaction.is_parent ||
      transaction.is_child ||
      transaction.tombstone
    ) {
      continue;
    }
    const signature = `${transaction.date}|${transaction.amount}|${transaction.account}|${transaction.notes ?? ''}`;
    bySignature.set(signature, [
      ...(bySignature.get(signature) ?? []),
      transaction,
    ]);

    if (!transaction.category && transaction.amount < 0) {
      findings.push({
        id: `uncategorized:${transaction.id}`,
        severity: 'low',
        title: t('Uncategorized expense'),
        description: t('{{date}} · amount {{amount}}', {
          date: transaction.date,
          amount: transaction.amount / 100,
        }),
        transactionId: transaction.id,
      });
    }
  }

  for (const [signature, duplicates] of bySignature) {
    if (duplicates.length > 1) {
      findings.push({
        id: `duplicate:${signature}`,
        severity: 'medium',
        title: t('Possible duplicate transaction'),
        description: t('{{count}} identical transactions on {{date}}', {
          count: duplicates.length,
          date: duplicates[0].date,
        }),
        transactionId: duplicates[0].id,
      });
    }
  }

  for (const transaction of transactions) {
    if (transaction.transfer_id && !transaction.payee) {
      findings.push({
        id: `transfer:${transaction.id}`,
        severity: 'high',
        title: t('Incomplete transfer'),
        description: t(
          'Transaction {{id}} is only partially linked as a transfer.',
          {
            id: transaction.id,
          },
        ),
        transactionId: transaction.id,
      });
    }
  }

  const negativeAmounts = transactions
    .filter(transaction => transaction.amount < -10000)
    .map(transaction => Math.abs(transaction.amount))
    .sort((left, right) => left - right);
  if (negativeAmounts.length >= 4) {
    const median = negativeAmounts[Math.floor(negativeAmounts.length / 2)] ?? 0;
    for (const transaction of transactions) {
      if (
        transaction.amount < 0 &&
        Math.abs(transaction.amount) > 100000 &&
        Math.abs(transaction.amount) > median * 20 &&
        !transaction.is_parent &&
        !transaction.is_child
      ) {
        findings.push({
          id: `unusual:${transaction.id}`,
          severity: 'medium',
          title: t('Unusual amount'),
          description: t(
            'The expense of {{amount}} is far above the median of the largest expenses.',
            { amount: Math.abs(transaction.amount) / 100 },
          ),
          transactionId: transaction.id,
        });
      }
    }
  }

  const accountIds = new Set(accounts.map(account => account.id));
  for (const transaction of transactions) {
    if (!accountIds.has(transaction.account)) {
      findings.push({
        id: `account:${transaction.id}`,
        severity: 'high',
        title: t('Missing or inactive account'),
        description: t(
          'The transaction points to an account that is not available.',
        ),
        transactionId: transaction.id,
      });
    }
  }

  for (const schedule of schedules) {
    if (!schedule.next_date && !schedule.completed) {
      findings.push({
        id: `schedule:${schedule.id}`,
        severity: 'low',
        title: t('Schedule without a next date'),
        description: schedule.name || t('Unnamed schedule'),
      });
    }
  }

  return findings;
}

export function suggestCategoryFromHistory(
  payeeId: string | null | undefined,
  notes: string,
  transactions: readonly TransactionEntity[],
) {
  const normalizedNotes = notes.trim().toLowerCase();
  const candidates = transactions.filter(transaction => {
    if (payeeId && transaction.payee === payeeId) {
      return true;
    }
    return (
      normalizedNotes.length >= 3 &&
      (transaction.notes ?? '').toLowerCase().includes(normalizedNotes)
    );
  });
  const counts = new Map<string, number>();
  for (const transaction of candidates) {
    if (transaction.category) {
      counts.set(
        transaction.category,
        (counts.get(transaction.category) ?? 0) + 1,
      );
    }
  }
  return [...counts.entries()].sort(
    (left, right) => right[1] - left[1],
  )[0]?.[0];
}

export function suggestPayeeFromNotes(
  notes: string,
  payees: readonly { id: string; name: string }[],
) {
  const normalized = notes.trim().toLowerCase();
  if (!normalized) {
    return null;
  }
  return (
    payees.find(payee => normalized.includes(payee.name.toLowerCase()))?.id ??
    null
  );
}
