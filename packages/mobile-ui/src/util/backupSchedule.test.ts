import { describe, expect, it } from 'vitest';

import {
  getBackupSlot,
  isBackupDue,
  recordBackupAttempt,
} from './backupSchedule';

const at = (hours: number, minutes = 0, day = 10) =>
  new Date(2026, 2, day, hours, minutes).getTime();

describe('backup schedule', () => {
  it('runs at 0h, 6h, 12h and 18h', () => {
    expect(getBackupSlot(at(5, 59))).toBe(at(0));
    expect(getBackupSlot(at(6))).toBe(at(6));
    expect(getBackupSlot(at(17, 30))).toBe(at(12));
    expect(getBackupSlot(at(23, 59))).toBe(at(18));
  });

  it('runs once for each time, even if the app was closed then', () => {
    const state = recordBackupAttempt(null, at(9), true);

    expect(isBackupDue(null, at(9))).toBe(true);
    expect(isBackupDue(state, at(11, 59))).toBe(false);
    expect(isBackupDue(state, at(12))).toBe(true);
  });

  it('tries again after 30 minutes and then waits for the next time', () => {
    const first = recordBackupAttempt(null, at(6), false);
    expect(isBackupDue(first, at(6, 29))).toBe(false);
    expect(isBackupDue(first, at(6, 30))).toBe(true);

    const second = recordBackupAttempt(first, at(6, 30), false);
    expect(isBackupDue(second, at(11, 59))).toBe(false);
    expect(isBackupDue(second, at(12))).toBe(true);
  });

  it('starts counting again at the next time', () => {
    const failed = recordBackupAttempt(null, at(6), false);

    expect(recordBackupAttempt(failed, at(12), false).failures).toBe(1);
  });
});
