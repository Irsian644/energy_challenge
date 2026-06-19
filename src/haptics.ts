// Guarded haptic feedback — no-ops if unsupported.
import * as Haptics from 'expo-haptics'

export function tap() {
  try {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)
  } catch {
    /* ignore */
  }
}

export function success() {
  try {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
  } catch {
    /* ignore */
  }
}

export function warn() {
  try {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning)
  } catch {
    /* ignore */
  }
}
