import { hapticFeedback } from '@telegram-apps/sdk'

export function hapticTap(): void {
  try {
    if (hapticFeedback.impactOccurred.isAvailable()) {
      hapticFeedback.impactOccurred('medium'); return
    }
    navigator.vibrate?.(10)
  } catch { /* noop */ }
}

export function hapticSuccess(): void {
  try {
    if (hapticFeedback.notificationOccurred.isAvailable()) {
      hapticFeedback.notificationOccurred('success'); return
    }
    navigator.vibrate?.([10, 30, 10])
  } catch { /* noop */ }
}

export function hapticError(): void {
  try {
    if (hapticFeedback.notificationOccurred.isAvailable()) {
      hapticFeedback.notificationOccurred('error'); return
    }
    navigator.vibrate?.([30, 50, 30])
  } catch { /* noop */ }
}

export function hapticSelection(): void {
  try {
    if (hapticFeedback.selectionChanged.isAvailable()) {
      hapticFeedback.selectionChanged()
    }
  } catch { /* noop */ }
}
