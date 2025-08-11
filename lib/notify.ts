// lib/notify.ts
import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import { Platform } from 'react-native';

// Show alerts in foreground (no sound by default)
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});

async function ensureAndroidChannel() {
  if (Platform.OS === 'android') {
    // High importance + vibration pattern so devices on vibrate will buzz
    await Notifications.setNotificationChannelAsync('default', {
      name: 'Default',
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 200, 150, 200],
      lightColor: '#FF231F7C',
      sound: null, // no sound; device vibration handles the buzz
    });
  }
}

export async function ensurePushPermission(): Promise<boolean> {
  await ensureAndroidChannel();
  if (!Device.isDevice) return true;
  const current = await Notifications.getPermissionsAsync();
  if (current.status === 'granted') return true;
  const req = await Notifications.requestPermissionsAsync();
  return req.status === 'granted';
}

export async function scheduleTestNotification() {
  await ensureAndroidChannel();
  return Notifications.scheduleNotificationAsync({
    content: { title: 'Test ping', body: 'This is Guardrail saying hello.' },
    trigger: { seconds: 3 },
  });
}

// Repeating daily morning check-in (no blanket cancel here to avoid nuking other reminders)
export async function scheduleDailyCheckIn(hour = 9, minute = 0) {
  await ensureAndroidChannel();
  return Notifications.scheduleNotificationAsync({
    content: {
      title: 'Morning Check-in',
      body: 'Set today’s plan and back up yesterday’s results.',
      data: { screen: '/(tabs)/checkin' },
      androidChannelId: 'default',
    },
    trigger: { hour, minute, repeats: true },
  });
}

export async function cancelAllScheduled() {
  return Notifications.cancelAllScheduledNotificationsAsync();
}

export async function sendSupportive(body: string) {
  await ensureAndroidChannel();
  return Notifications.scheduleNotificationAsync({
    content: { title: 'Guardrail', body, androidChannelId: 'default' },
    trigger: null,
  });
}

export async function sendBlunt(body: string) {
  await ensureAndroidChannel();
  return Notifications.scheduleNotificationAsync({
    content: { title: 'Heads up', body, androidChannelId: 'default' },
    trigger: null,
  });
}

// Afternoon repeating helper (still optional; kept for convenience)
export async function scheduleAfternoonReminder(hour = 16, minute = 0, body = 'Remember your plan tonight.') {
  await ensureAndroidChannel();
  return Notifications.scheduleNotificationAsync({
    content: { title: 'Afternoon check', body, data: { screen: '/(tabs)/checkin' }, androidChannelId: 'default' },
    trigger: { hour, minute, repeats: true },
  });
}

// NEW: one-off reminder today at a specific HH:MM (24h clock). If the time has passed, skip it for today.
export async function scheduleTodayAt(hour: number, minute: number, body: string) {
  await ensureAndroidChannel();
  const now = new Date();
  const when = new Date();
  when.setHours(hour, minute, 0, 0);
  if (when.getTime() <= now.getTime()) return null; // don’t schedule past times today
  return Notifications.scheduleNotificationAsync({
    content: { title: 'Reminder', body, data: { screen: '/(tabs)/checkin' }, androidChannelId: 'default' },
    trigger: when,
  });
}
