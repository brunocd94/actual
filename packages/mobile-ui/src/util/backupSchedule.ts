// The automatic backup runs at 0h, 6h, 12h and 18h of the device's clock.
const HOURS_BETWEEN = 6;
export const BACKUP_RETRY_MS = 30 * 60 * 1000;
// The attempt at the scheduled time and one more after it.
const MAX_FAILURES = 2;

export type BackupScheduleState = {
  // Start of the scheduled time this state is about.
  slot: number;
  isDone: boolean;
  failures: number;
  failedAt: number;
};

export function getBackupSlot(now: number) {
  const date = new Date(now);
  date.setHours(
    Math.floor(date.getHours() / HOURS_BETWEEN) * HOURS_BETWEEN,
    0,
    0,
    0,
  );
  return date.getTime();
}

// A time that passed with the app closed is still due when it opens.
export function isBackupDue(state: BackupScheduleState | null, now: number) {
  if (!state || state.slot !== getBackupSlot(now)) {
    return true;
  }
  return (
    !state.isDone &&
    state.failures < MAX_FAILURES &&
    now - state.failedAt >= BACKUP_RETRY_MS
  );
}

export function recordBackupAttempt(
  state: BackupScheduleState | null,
  now: number,
  isSuccess: boolean,
): BackupScheduleState {
  const slot = getBackupSlot(now);
  const previous = state?.slot === slot ? state.failures : 0;
  return {
    slot,
    isDone: isSuccess,
    failures: isSuccess ? 0 : previous + 1,
    failedAt: isSuccess ? 0 : now,
  };
}

export function readBackupScheduleState(
  key: string,
): BackupScheduleState | null {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(key) ?? 'null');
    return value && typeof value === 'object' && 'slot' in value
      ? (value as BackupScheduleState)
      : null;
  } catch {
    return null;
  }
}

export function writeBackupScheduleState(
  key: string,
  state: BackupScheduleState,
) {
  localStorage.setItem(key, JSON.stringify(state));
}
