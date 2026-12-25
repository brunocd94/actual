package org.myfinances;

import static org.junit.Assert.assertEquals;

import java.util.Calendar;
import java.util.GregorianCalendar;
import java.util.TimeZone;
import org.junit.Test;

public class BackupTimesTest {

    private static final TimeZone ZONE = TimeZone.getTimeZone("America/Sao_Paulo");

    private static long at(int day, int hour, int minute) {
        Calendar time = new GregorianCalendar(ZONE);
        time.clear();
        time.set(2026, Calendar.MARCH, day, hour, minute);
        return time.getTimeInMillis();
    }

    @Test
    public void picksTheNextOfTheFourTimes() {
        assertEquals(at(10, 6, 0), BackupTimes.next(at(10, 0, 0), ZONE));
        assertEquals(at(10, 12, 0), BackupTimes.next(at(10, 11, 59), ZONE));
        assertEquals(at(10, 18, 0), BackupTimes.next(at(10, 12, 0), ZONE));
    }

    @Test
    public void goesOnToMidnightOfTheNextDay() {
        assertEquals(at(11, 0, 0), BackupTimes.next(at(10, 23, 30), ZONE));
    }
}
