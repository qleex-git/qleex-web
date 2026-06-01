/**
 * Frontend mirror of the backend `app.feature-flags.masters-availability` gate.
 * Controls whether the slot-accurate date/time availability UI is shown on the
 * catalog. Default OFF so the feature dark-launches in lockstep with the
 * backend; flip `NEXT_PUBLIC_MASTERS_AVAILABILITY_ENABLED=true` to enable.
 *
 * Inlined at build time (NEXT_PUBLIC_*), so this is safe in both server and
 * client components.
 */
export function isMastersAvailabilityEnabled(): boolean {
  return process.env.NEXT_PUBLIC_MASTERS_AVAILABILITY_ENABLED === 'true'
}

/** Time-of-day window tokens shared by the UI and the `tod` URL param. */
export const TIME_OF_DAY_OPTIONS = [
  { token: 'morning', label: 'Утро', hint: '06:00–12:00' },
  { token: 'afternoon', label: 'День', hint: '12:00–17:00' },
  { token: 'evening', label: 'Вечер', hint: '17:00–23:00' },
] as const
