// Guarded local-notification helper. Dynamic import keeps expo-notifications
// off the critical startup path until a notification is actually needed.

import { Platform } from 'react-native'
import { APP_NOTIFICATION_NAME, NOTIFICATION_CHANNEL_ID, setupNotifications } from './notificationSetup'

export async function notifyAlert(title: string, body: string): Promise<boolean> {
  try {
    await setupNotifications()
    const Notifications = await import('expo-notifications')
    const { status } = await Notifications.getPermissionsAsync()
    if (status !== 'granted') {
      const req = await Notifications.requestPermissionsAsync()
      if (req.status !== 'granted') return false
    }
    await Notifications.scheduleNotificationAsync({
      content: {
        title: APP_NOTIFICATION_NAME,
        subtitle: Platform.OS === 'ios' ? title : undefined,
        body: Platform.OS === 'android' ? `${title}: ${body}` : body,
        sound: false,
        data: { app: APP_NOTIFICATION_NAME, alertTitle: title },
        ...(Platform.OS === 'android' ? { channelId: NOTIFICATION_CHANNEL_ID } : {}),
      },
      trigger: null,
    })
    return true
  } catch {
    return false
  }
}
