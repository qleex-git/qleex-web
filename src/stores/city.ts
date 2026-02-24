import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export interface City {
  id: string
  name: string
  slug: string
}

// Пока только Екатеринбург. Список расширяется на бэке.
export const CITIES: City[] = [
  { id: '1', name: 'Екатеринбург', slug: 'ekaterinburg' },
]

interface CityState {
  selectedCity: City
  setCity: (city: City) => void
}

export const useCityStore = create<CityState>()(
  persist(
    (set) => ({
      selectedCity: CITIES[0],
      setCity: (city) => set({ selectedCity: city }),
    }),
    { name: 'qlee-city' }
  )
)
