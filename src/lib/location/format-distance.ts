/**
 * Human-readable distance badge label from a distance already expressed in
 * KILOMETRES (the shape the catalog API returns on `MasterProfileSummary.distanceKm`).
 *
 * Distinct from `formatDistance(meters)` in `./distance.ts`, which formats a
 * raw metre value computed client-side via `haversineMeters`. This helper is
 * the card/UI presenter for the server-provided `distanceKm` field.
 *
 * Rules (RU locale, comma decimal separator):
 *   - null / undefined / negative / non-finite → `null` (render nothing)
 *   - < 0.1 km                → «менее 100 м» (never «0 м»)
 *   - < 1 km                  → «{round to nearest 50 m} м» (e.g. 0.32 → «300 м»)
 *   - 1 km ≤ d < 100 km       → «{1 decimal, trailing-zero-trimmed} км»
 *                               (1.0 → «1 км», 1.25 → «1,3 км»)
 *   - ≥ 100 km                → «{integer} км»
 */
export function formatDistance(km: number | null | undefined): string | null {
  if (km == null || !Number.isFinite(km) || km < 0) return null

  if (km < 1) {
    if (km < 0.1) return 'менее 100 м'
    const meters = Math.round((km * 1000) / 50) * 50
    // A value like 0.99 km rounds to 1000 m — present it as «1 км», never «1000 м».
    if (meters >= 1000) return '1 км'
    return `${meters} м`
  }

  if (km >= 100) {
    return `${Math.round(km)} км`
  }

  // One decimal, half-up rounding, RU comma separator, trailing «.0» trimmed.
  const rounded = Math.round(km * 10) / 10
  return `${rounded.toString().replace('.', ',')} км`
}
