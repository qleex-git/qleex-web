import type { DegradedMode, PrecisionLevel } from './types'

/**
 * Detects degraded-mode states for the map/routing UX so pages can render
 * a graceful fallback instead of a blank map.
 *
 * Called from LocationCard + CatalogMapView + DirectionsButton at render
 * time. The 4 modes are not mutually exclusive — priority order matches
 * what the user needs to know first:
 *   1. NO_EXACT_COORDS — nothing to show on a map
 *   2. TILES_FAILED    — we can't render the map base
 *   3. GEOCODER_FAILED — we can't verify the address the user is picking
 *   4. PROVIDER_UNAVAILABLE — a specific route provider is down
 *
 * `null` means "happy path".
 */
export interface DegradedInput {
  precisionLevel: PrecisionLevel
  lat?: number | null
  lng?: number | null
  /** true when the maplibre style JSON failed to load. */
  tilesLoaded: boolean
  /** Unix ms of the last successful DaData call (any). */
  geocoderLastOkAt?: number | null
  /** Optional per-provider probe result ({ yandex: true, ... }). */
  providerChecks?: Partial<Record<string, boolean>>
  now?: number
}

const GEOCODER_DOWN_WINDOW_MS = 120_000

export function detectDegradedMode(input: DegradedInput): DegradedMode | null {
  const {
    precisionLevel,
    lat,
    lng,
    tilesLoaded,
    geocoderLastOkAt = null,
    providerChecks,
    now = Date.now(),
  } = input

  if (precisionLevel === 'NONE' || lat == null || lng == null) {
    return { kind: 'NO_EXACT_COORDS' }
  }

  if (!tilesLoaded) {
    return { kind: 'TILES_FAILED' }
  }

  if (geocoderLastOkAt != null && now - geocoderLastOkAt > GEOCODER_DOWN_WINDOW_MS) {
    return { kind: 'GEOCODER_FAILED' }
  }

  if (providerChecks) {
    for (const [provider, isUp] of Object.entries(providerChecks)) {
      if (isUp === false) {
        return { kind: 'PROVIDER_UNAVAILABLE', provider }
      }
    }
  }

  return null
}

/** Human-readable copy for the degraded-mode banner. */
export function describeDegraded(mode: DegradedMode): string {
  switch (mode.kind) {
    case 'NO_EXACT_COORDS':
      return 'Точный адрес будет доступен после подтверждения записи'
    case 'TILES_FAILED':
      return 'Карта временно недоступна. Адрес по-прежнему можно открыть в картографическом приложении.'
    case 'GEOCODER_FAILED':
      return 'Подсказки адреса временно недоступны — можно ввести вручную'
    case 'PROVIDER_UNAVAILABLE':
      return `Провайдер ${mode.provider} сейчас недоступен — выберите другой`
  }
}
