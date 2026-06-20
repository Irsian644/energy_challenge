/** VoltGuard-branded local notification channel + handler (dev build / Android channel name). */
import { Platform } from 'react-native'

export const APP_NOTIFICATION_NAME = 'VoltGuard'
export const NOTIFICATION_CHANNEL_ID = 'voltguard-alerts'

let configured = false

export async function setupNotifications(): Promise<void> {
  if (configured) return
  try {
    const Notifications = await import('expo-notifications')
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: false,
        shouldSetBadge: false,
      }),
    })
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync(NOTIFICATION_CHANNEL_ID, {
        name: APP_NOTIFICATION_NAME,
        importance: Notifications.AndroidImportance.HIGH,
        sound: null,
        vibrationPattern: [0, 250],
        lightColor: '#0E8C7F',
      })
    }
    configured = true
  } catch {
    /* expo-notifications unavailable in some test environments */
  }
}
