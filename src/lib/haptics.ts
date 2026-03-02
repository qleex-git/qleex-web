export function hapticTap(): void {
  try { navigator.vibrate?.(10) } catch { /* noop */ }
}

export function hapticSuccess(): void {
  try { navigator.vibrate?.([10, 30, 10]) } catch { /* noop */ }
}
