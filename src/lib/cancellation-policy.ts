import { isPaymentsEnabled } from './payments-enabled'

/**
 * Trust-line label for a master's free-cancellation policy, shown on master
 * profiles and the booking-confirm screen.
 *
 * Offline Settlement Mode (payments off): there is no deposit, so a booking can
 * always be cancelled for free up to its start time — a «за N ч» cutoff has no
 * teeth and would imply a non-existent penalty. We therefore collapse to the
 * «в любое время» variant whenever payments are off. When payments are
 * re-enabled the master's configured window drives the label again.
 *
 * @param windowHours `master.cancellationWindowHours` (0 = anytime)
 * @param suffix optional trailing text, e.g. ' до записи' on the confirm screen.
 *   Only applies to the «за N ч» variant — it is intentionally dropped in the
 *   «в любое время» branch (payments off or windowHours === 0), which has no
 *   window to qualify.
 */
export function freeCancellationLabel(windowHours: number, suffix = ''): string {
  if (!isPaymentsEnabled() || windowHours === 0) {
    return 'Бесплатная отмена в любое время'
  }
  return `Бесплатная отмена за ${windowHours} ч${suffix}`
}
