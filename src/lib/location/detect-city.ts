import type { LatLng } from './types'
import { reverseGeocode } from './geocoding'
import { findCityByToken, type City } from '@/stores/city'

/**
 * Resolve a browser-geolocation point to a known Qleex {@link City} (the active
 * "Определить автоматически" path, Yandex-Eda-style). Reuses the quota-guarded
 * DaData reverse-geocode (`/api/dadata?op=reverse`) and the city resolver.
 *
 * Confidence is gated so a coarse fix never silently switches the user's city:
 *  - `high` — the reverse-geocode resolved a served city AND the GPS fix is
 *    city-grade AND DaData's `qc_geo` is determined. Caller may auto-set.
 *  - `low`  — resolved a city but the fix is coarse (desktop WiFi / corp NAT can
 *    be kilometres off) or `qc_geo` is undetermined. Caller should CONFIRM
 *    ("Похоже, вы в …?") rather than switch.
 *  - `city: null` — the point is outside the served city list; keep current city.
 */
export interface CityDetectionOutcome {
  city: City | null
  confidence: 'high' | 'low'
}

/**
 * Above this horizontal accuracy (metres) a fix is too coarse to trust for a
 * silent pick. ~10 km is the city-level threshold used across the industry
 * (a desktop WiFi/IP fix is often 30–100 km). Below it, a fix is city-grade.
 */
export const CITY_GRADE_ACCURACY_M = 10_000

/**
 * DaData `qc_geo` grades that justify a SILENT city switch:
 *  - "0" house-exact · "1" house-nearest · "2" street-range · "3" street.
 *
 * A "4" (city-centroid only) or "5"/absent (undetermined) is deliberately
 * EXCLUDED. DaData routinely attributes a satellite settlement to its oblast
 * capital with `qc_geo='4'` — accepting that as `high` would silently strand a
 * suburban user in the wrong city (the failure the confidence gate exists to
 * prevent). "4" is downgraded to `low` so the confirm plate asks instead of
 * auto-switching.
 */
const SILENT_SWITCH_QC = new Set(['0', '1', '2', '3'])

export async function resolveCityFromPoint(
  point: LatLng,
  accuracyMeters?: number | null,
): Promise<CityDetectionOutcome> {
  const suggestion = await reverseGeocode(point)
  const cityName = suggestion?.data?.city ?? null
  const city = findCityByToken(cityName) ?? null
  if (!city) return { city: null, confidence: 'low' }

  const qc = suggestion?.data?.qc_geo
  const geoDetermined = qc != null && SILENT_SWITCH_QC.has(qc)
  const accuracyOk = accuracyMeters == null || accuracyMeters <= CITY_GRADE_ACCURACY_M
  return { city, confidence: geoDetermined && accuracyOk ? 'high' : 'low' }
}
