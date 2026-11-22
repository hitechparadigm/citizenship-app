import * as Notifications from "expo-notifications";

Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
});

/** Schedules (or clears) a daily study reminder. Returns false if permission was denied. */
export async function setDailyReminder(hour: number | undefined, title: string, body: string): Promise<boolean> {
  await Notifications.cancelAllScheduledNotificationsAsync();
  if (hour === undefined) return true;
  const { status } = await Notifications.requestPermissionsAsync();
  if (status !== "granted") return false;
  await Notifications.scheduleNotificationAsync({
    content: { title, body },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour, minute: 0 },
  });
  return true;
}

export const remindersSupported = true;
