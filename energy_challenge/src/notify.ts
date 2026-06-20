// Guarded local-notification helper. Dynamic import keeps expo-notifications
// off the critical startup path until a notification is actually needed.

let configured = false

async function ensure(): Promise<boolean> {
  try {
    const Notifications = await import('expo-notifications')
    if (!configured) {
      Notifications.setNotificationHandler({
        handleNotification: async () => ({
          shouldShowBanner: true,
          shouldShowList: true,
          shouldPlaySound: false,
          shouldSetBadge: false,
        }),
      })
      configured = true
    }
    const { status } = await Notifications.getPermissionsAsync()
    if (status !== 'granted') {
      const req = await Notifications.requestPermissionsAsync()
      return req.status === 'granted'
    }
    return true
  } catch {
    return false
  }
}

export async function notifyAlert(title: string, body: string): Promise<boolean> {
  try {
    const ok = await ensure()
    if (!ok) return false
    const Notifications = await import('expo-notifications')
    await Notifications.scheduleNotificationAsync({
      content: { title, body, sound: false },
      trigger: null,
    })
    return true
  } catch {
    return false
  }
}
