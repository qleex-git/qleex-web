import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export interface City {
  id: string
  name: string
  slug: string
  timezone: string
  region?: string | null
  isPopular?: boolean
  activeMasterCount?: number
  availability?: 'SUPPORTED_WITH_SUPPLY' | 'SUPPORTED_NO_SUPPLY'
}

/**
 * Minimal bootstrap set for SSR / offline — NOT the source of truth.
 *
 * Top-25 cities by RU population, mirrored from backend `CityRegistry`. The
 * geo-detect middleware sets a `qleex_city_id` cookie, and on SSR we look up
 * the matching City record from this list to seed the store. If the detected
 * id is outside this list (smaller cities) we fall back to Moscow — the user
 * can still pick the right city via `<CitySheet>` which loads the full set
 * from `/api/v1/public/cities`.
 *
 * Default in this file is **Moscow** (highest-traffic city). The previous
 * default Ekaterinburg made geo-misdetected users see "wrong city" by
 * design — Moscow minimises that mismatch since most RU traffic hits it.
 */
export const FALLBACK_CITIES: City[] = [
  { id: 'moscow', name: 'Москва', slug: 'moscow', timezone: 'Europe/Moscow', isPopular: true },
  { id: 'spb', name: 'Санкт-Петербург', slug: 'spb', timezone: 'Europe/Moscow', isPopular: true },
  { id: 'novosibirsk', name: 'Новосибирск', slug: 'novosibirsk', timezone: 'Asia/Novosibirsk', isPopular: true },
  { id: 'ekaterinburg', name: 'Екатеринбург', slug: 'ekaterinburg', timezone: 'Asia/Yekaterinburg', isPopular: true },
  { id: 'kazan', name: 'Казань', slug: 'kazan', timezone: 'Europe/Moscow', isPopular: true },
  { id: 'nizhny-novgorod', name: 'Нижний Новгород', slug: 'nizhny-novgorod', timezone: 'Europe/Moscow', isPopular: true },
  { id: 'chelyabinsk', name: 'Челябинск', slug: 'chelyabinsk', timezone: 'Asia/Yekaterinburg', isPopular: true },
  { id: 'samara', name: 'Самара', slug: 'samara', timezone: 'Europe/Samara', isPopular: true },
  { id: 'ufa', name: 'Уфа', slug: 'ufa', timezone: 'Asia/Yekaterinburg', isPopular: true },
  { id: 'rostov', name: 'Ростов-на-Дону', slug: 'rostov-na-donu', timezone: 'Europe/Moscow', isPopular: true },
  { id: 'krasnoyarsk', name: 'Красноярск', slug: 'krasnoyarsk', timezone: 'Asia/Krasnoyarsk', isPopular: true },
  { id: 'perm', name: 'Пермь', slug: 'perm', timezone: 'Asia/Yekaterinburg', isPopular: true },
  { id: 'voronezh', name: 'Воронеж', slug: 'voronezh', timezone: 'Europe/Moscow', isPopular: false },
  { id: 'volgograd', name: 'Волгоград', slug: 'volgograd', timezone: 'Europe/Moscow', isPopular: false },
  { id: 'krasnodar', name: 'Краснодар', slug: 'krasnodar', timezone: 'Europe/Moscow', isPopular: true },
  { id: 'saratov', name: 'Саратов', slug: 'saratov', timezone: 'Europe/Moscow', isPopular: false },
  { id: 'tyumen', name: 'Тюмень', slug: 'tyumen', timezone: 'Asia/Yekaterinburg', isPopular: false },
  { id: 'tolyatti', name: 'Тольятти', slug: 'tolyatti', timezone: 'Europe/Samara', isPopular: false },
  { id: 'izhevsk', name: 'Ижевск', slug: 'izhevsk', timezone: 'Europe/Samara', isPopular: false },
  { id: 'barnaul', name: 'Барнаул', slug: 'barnaul', timezone: 'Asia/Barnaul', isPopular: false },
  { id: 'ulyanovsk', name: 'Ульяновск', slug: 'ulyanovsk', timezone: 'Europe/Samara', isPopular: false },
  { id: 'irkutsk', name: 'Иркутск', slug: 'irkutsk', timezone: 'Asia/Irkutsk', isPopular: false },
  { id: 'khabarovsk', name: 'Хабаровск', slug: 'khabarovsk', timezone: 'Asia/Vladivostok', isPopular: false },
  { id: 'yaroslavl', name: 'Ярославль', slug: 'yaroslavl', timezone: 'Europe/Moscow', isPopular: false },
  { id: 'vladivostok', name: 'Владивосток', slug: 'vladivostok', timezone: 'Asia/Vladivostok', isPopular: false },
  { id: 'kaliningrad', name: 'Калининград', slug: 'kaliningrad', timezone: 'Europe/Kaliningrad', isPopular: false },
]

/** Default = Moscow (highest-traffic, lowest UX cost on misdetection). */
export const DEFAULT_CITY: City = FALLBACK_CITIES[0]

/** Lookup helper used by SSR bootstrap path. Returns DEFAULT_CITY for unknown ids. */
export function findFallbackCity(id: string | null | undefined): City {
  if (!id) return DEFAULT_CITY
  return FALLBACK_CITIES.find((c) => c.id === id) ?? DEFAULT_CITY
}

/** Display label: "Name" or "Name, Region" for disambiguation */
export function cityLabel(city: City): string {
  return city.region ? `${city.name}, ${city.region}` : city.name
}

/** @deprecated Use backend-derived timezone via cityId. Kept for backward compatibility. */
export function getTimezoneByCity(cityName: string, cities?: City[]): string {
  const list = cities ?? FALLBACK_CITIES
  return list.find((c) => c.name === cityName)?.timezone ?? 'Europe/Moscow'
}

interface CityState {
  selectedCity: City
  /**
   * `true` while the user has not explicitly picked a city. Set to `false`
   * once they confirm in the soft banner OR pick via the city sheet. Used
   * by `CityConfirmBanner` to decide whether to show — once explicit, we
   * never re-prompt within the cookie TTL.
   */
  isInferred: boolean
  /**
   * Bootstrap setter — used by the SSR provider on mount with the city
   * inferred from cookie / `x-detected-city-id` header. No-op if the user
   * has already explicitly picked a city in this session.
   */
  setInitialCity: (city: City) => void
  /** Explicit user action — picks the city and marks selection as confirmed. */
  setCity: (city: City) => void
}

export const useCityStore = create<CityState>()(
  persist(
    (set, get) => ({
      // SSR-stable default. Real value is overwritten by `setInitialCity` on
      // first client mount (from cookie / x-detected-city-id) — see
      // `<CityProvider>` in app/layout.tsx.
      selectedCity: DEFAULT_CITY,
      isInferred: true,
      setInitialCity: (city) => {
        // Only reset to inferred if user hasn't made an explicit pick.
        if (!get().isInferred) return
        set({ selectedCity: city, isInferred: true })
      },
      setCity: (city) => {
        set({ selectedCity: city, isInferred: false })
        // Mirror to cookie so SSR on next visit reads the explicit choice
        // without going through GeoIP again. Browsers persist the flag
        // independently from localStorage in case localStorage is disabled.
        if (typeof document !== 'undefined') {
          const oneYear = 60 * 60 * 24 * 365
          const domain = process.env.NODE_ENV === 'production' ? '; Domain=.qleex.com' : ''
          const secure = process.env.NODE_ENV === 'production' ? '; Secure' : ''
          document.cookie = `qleex_city_id=${city.id}; Max-Age=${oneYear}; Path=/; SameSite=Lax${secure}${domain}`
          document.cookie = `qleex_city_clarified=TRUE; Max-Age=${oneYear}; Path=/; SameSite=Lax${secure}${domain}`
        }
      },
    }),
    {
      name: 'qleex-city',
      // Bump when the persisted shape changes so stale payloads from older clients
      // don't silently rehydrate into an invalid state (e.g. missing `timezone`).
      version: 2,
      // Explicit field pick (re-audit N22): the previous `{...fallback,
      // ...p.selectedCity}` spread let ANY field in the persisted payload
      // rehydrate, including stale or hostile keys that a future deserializer
      // might trust. Picking known City fields by name makes the storage
      // contract explicit and prunes unknown keys on read.
      migrate: (persisted: unknown) => {
        const p = persisted as { selectedCity?: Partial<City>; isInferred?: boolean } | null
        const fallback = DEFAULT_CITY
        const saved = p?.selectedCity
        if (!saved?.id || !saved.timezone || !saved.name || !saved.slug) {
          return { selectedCity: fallback, isInferred: true } as CityState
        }
        // Validate optional fields — an untrusted payload could set e.g.
        // `activeMasterCount: "evil"` or `availability: "UNSUPPORTED"` and
        // still satisfy the required-fields check above.
        const isPopular = typeof saved.isPopular === 'boolean' ? saved.isPopular : undefined
        const activeMasterCount =
          typeof saved.activeMasterCount === 'number' && Number.isFinite(saved.activeMasterCount)
            ? saved.activeMasterCount
            : undefined
        const availability =
          saved.availability === 'SUPPORTED_WITH_SUPPLY' || saved.availability === 'SUPPORTED_NO_SUPPLY'
            ? saved.availability
            : undefined
        const picked: City = {
          id: saved.id,
          name: saved.name,
          slug: saved.slug,
          timezone: saved.timezone,
          region: typeof saved.region === 'string' ? saved.region : null,
          isPopular,
          activeMasterCount,
          availability,
        }
        // Migrating from v1 (no isInferred field) → assume inferred so we
        // give returning users a chance to confirm via the new banner.
        const isInferred = typeof p?.isInferred === 'boolean' ? p.isInferred : true
        return { selectedCity: picked, isInferred } as CityState
      },
    },
  ),
)
