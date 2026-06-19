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

export async function resolveCityFromPoint(
  point: LatLng,
  accuracyMeters?: number | null,
): Promise<CityDetectionOutcome> {
  const suggestion = await reverseGeocode(point)
  const cityName = suggestion?.data?.city ?? null
  const city = findCityByToken(cityName) ?? null
  if (!city) return { city: null, confidence: 'low' }

  // qc_geo: "0" exact … "4" city, "5"/absent = undetermined. For a *city*
  // decision even a city-level ("4") match is acceptable; only undetermined is weak.
  const qc = suggestion?.data?.qc_geo
  const geoDetermined = qc != null && qc !== '5'
  const accuracyOk = accuracyMeters == null || accuracyMeters <= CITY_GRADE_ACCURACY_M
  return { city, confidence: geoDetermined && accuracyOk ? 'high' : 'low' }
}
