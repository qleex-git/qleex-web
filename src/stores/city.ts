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
    { name: 'qleex-city' },
  ),
)
