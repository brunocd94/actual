package org.myfinances;

import java.util.Calendar;
import java.util.TimeZone;

/** The times of the automatic backup: 0h, 6h, 12h and 18h of the device. */
final class BackupTimes {

    private static final int HOURS_BETWEEN = 6;

    private BackupTimes() {}

    /** The first backup time after {@code now}. */
    static long next(long now, TimeZone zone) {
        Calendar time = Calendar.getInstance(zone);
        time.setTimeInMillis(now);
        int hour = (time.get(Calendar.HOUR_OF_DAY) / HOURS_BETWEEN + 1) * HOURS_BETWEEN;
        // An hour of 24 rolls over to midnight of the next day.
        time.set(Calendar.HOUR_OF_DAY, hour);
        time.set(Calendar.MINUTE, 0);
        time.set(Calendar.SECOND, 0);
        time.set(Calendar.MILLISECOND, 0);
        return time.getTimeInMillis();
    }
}
