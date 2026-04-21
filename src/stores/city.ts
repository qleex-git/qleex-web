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

/** Minimal bootstrap set for SSR / offline — NOT the source of truth */
export const FALLBACK_CITIES: City[] = [
  { id: 'moscow', name: 'Москва', slug: 'moscow', timezone: 'Europe/Moscow', isPopular: true },
  { id: 'spb', name: 'Санкт-Петербург', slug: 'spb', timezone: 'Europe/Moscow', isPopular: true },
  { id: 'novosibirsk', name: 'Новосибирск', slug: 'novosibirsk', timezone: 'Asia/Novosibirsk', isPopular: true },
  { id: 'ekaterinburg', name: 'Екатеринбург', slug: 'ekaterinburg', timezone: 'Asia/Yekaterinburg', isPopular: true },
  { id: 'kazan', name: 'Казань', slug: 'kazan', timezone: 'Europe/Moscow', isPopular: true },
]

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
  setCity: (city: City) => void
}

export const useCityStore = create<CityState>()(
  persist(
    (set) => ({
      selectedCity: FALLBACK_CITIES.find((c) => c.id === 'ekaterinburg')!,
      setCity: (city) => set({ selectedCity: city }),
    }),
    {
      name: 'qleex-city',
      // Bump when the persisted shape changes so stale payloads from older clients
      // don't silently rehydrate into an invalid state (e.g. missing `timezone`).
      version: 1,
      // Explicit field pick (re-audit N22): the previous `{...fallback,
      // ...p.selectedCity}` spread let ANY field in the persisted payload
      // rehydrate, including stale or hostile keys that a future deserializer
      // might trust. Picking known City fields by name makes the storage
      // contract explicit and prunes unknown keys on read.
      migrate: (persisted: unknown) => {
        const p = persisted as { selectedCity?: Partial<City> } | null
        const fallback = FALLBACK_CITIES.find((c) => c.id === 'ekaterinburg')!
        const saved = p?.selectedCity
        if (!saved?.id || !saved.timezone || !saved.name || !saved.slug) {
          return { selectedCity: fallback } as CityState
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
        return { selectedCity: picked } as CityState
      },
    },
  ),
)
