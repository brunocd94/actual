import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import type { Reminder } from '@myfinances/core/types/prefs';

// Notifications are shown by Android; in the browser only the plan is kept.
function isSupported() {
  return Capacitor.isNativePlatform();
}

export async function requestReminderPermission() {
  if (!isSupported()) {
    return true;
  }
  const current = await LocalNotifications.checkPermissions();
  if (current.display === 'granted') {
    return true;
  }
  const asked = await LocalNotifications.requestPermissions();
  return asked.display === 'granted';
}

// Returns whether the reminders are going to be shown.
export async function replaceScheduledReminders(
  reminders: readonly Reminder[],
) {
  if (!isSupported()) {
    return true;
  }
  const { notifications } = await LocalNotifications.getPending();
  if (notifications.length > 0) {
    await LocalNotifications.cancel({ notifications });
  }
  const { display } = await LocalNotifications.checkPermissions();
  if (display !== 'granted') {
    return false;
  }
  if (reminders.length > 0) {
    await LocalNotifications.schedule({
      notifications: reminders.map((reminder, index) => ({
        id: index + 1,
        title: reminder.title,
        body: reminder.body,
        largeBody: reminder.body,
        // Exact alarms need a permission the app does not ask for.
        isExactNotification: false,
        schedule: { at: new Date(reminder.at), allowWhileIdle: true },
        extra: { path: reminder.path },
      })),
    });
  }
  return true;
}

// Calls back with the screen of a tapped notification. Returns the way out.
export function listenReminderTaps(onTap: (path: string) => void) {
  if (!isSupported()) {
    return () => undefined;
  }
  const listener = LocalNotifications.addListener(
    'localNotificationActionPerformed',
    ({ notification }) => {
      const path: unknown = notification.extra?.path;
      if (typeof path === 'string') {
        onTap(path);
      }
    },
  );
  return () => void listener.then(handle => handle.remove());
}
