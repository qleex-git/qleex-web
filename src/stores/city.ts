import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export interface City {
  id: string
  name: string
  slug: string
  timezone: string
}

export const CITIES: City[] = [
  // Europe/Kaliningrad (UTC+2)
  { id: 'kaliningrad', name: 'Калининград', slug: 'kaliningrad', timezone: 'Europe/Kaliningrad' },

  // Europe/Moscow (UTC+3)
  { id: 'moscow', name: 'Москва', slug: 'moscow', timezone: 'Europe/Moscow' },
  { id: 'spb', name: 'Санкт-Петербург', slug: 'spb', timezone: 'Europe/Moscow' },
  { id: 'nizhny', name: 'Нижний Новгород', slug: 'nizhny-novgorod', timezone: 'Europe/Moscow' },
  { id: 'kazan', name: 'Казань', slug: 'kazan', timezone: 'Europe/Moscow' },
  { id: 'rostov', name: 'Ростов-на-Дону', slug: 'rostov-na-donu', timezone: 'Europe/Moscow' },
  { id: 'voronezh', name: 'Воронеж', slug: 'voronezh', timezone: 'Europe/Moscow' },
  { id: 'krasnodar', name: 'Краснодар', slug: 'krasnodar', timezone: 'Europe/Moscow' },
  { id: 'sochi', name: 'Сочи', slug: 'sochi', timezone: 'Europe/Moscow' },
  { id: 'volgograd', name: 'Волгоград', slug: 'volgograd', timezone: 'Europe/Moscow' },
  { id: 'saratov', name: 'Саратов', slug: 'saratov', timezone: 'Europe/Moscow' },
  { id: 'yaroslavl', name: 'Ярославль', slug: 'yaroslavl', timezone: 'Europe/Moscow' },

  // Europe/Samara (UTC+4)
  { id: 'samara', name: 'Самара', slug: 'samara', timezone: 'Europe/Samara' },
  { id: 'izhevsk', name: 'Ижевск', slug: 'izhevsk', timezone: 'Europe/Samara' },
  { id: 'ulyanovsk', name: 'Ульяновск', slug: 'ulyanovsk', timezone: 'Europe/Samara' },
  { id: 'astrakhan', name: 'Астрахань', slug: 'astrakhan', timezone: 'Europe/Samara' },

  // Asia/Yekaterinburg (UTC+5)
  { id: 'ekaterinburg', name: 'Екатеринбург', slug: 'ekaterinburg', timezone: 'Asia/Yekaterinburg' },
  { id: 'chelyabinsk', name: 'Челябинск', slug: 'chelyabinsk', timezone: 'Asia/Yekaterinburg' },
  { id: 'tyumen', name: 'Тюмень', slug: 'tyumen', timezone: 'Asia/Yekaterinburg' },
  { id: 'ufa', name: 'Уфа', slug: 'ufa', timezone: 'Asia/Yekaterinburg' },
  { id: 'perm', name: 'Пермь', slug: 'perm', timezone: 'Asia/Yekaterinburg' },
  { id: 'orenburg', name: 'Оренбург', slug: 'orenburg', timezone: 'Asia/Yekaterinburg' },
  { id: 'surgut', name: 'Сургут', slug: 'surgut', timezone: 'Asia/Yekaterinburg' },

  // Asia/Omsk (UTC+6)
  { id: 'omsk', name: 'Омск', slug: 'omsk', timezone: 'Asia/Omsk' },

  // Asia/Novosibirsk (UTC+7)
  { id: 'novosibirsk', name: 'Новосибирск', slug: 'novosibirsk', timezone: 'Asia/Novosibirsk' },
  { id: 'barnaul', name: 'Барнаул', slug: 'barnaul', timezone: 'Asia/Novosibirsk' },
  { id: 'tomsk', name: 'Томск', slug: 'tomsk', timezone: 'Asia/Novosibirsk' },
  { id: 'kemerovo', name: 'Кемерово', slug: 'kemerovo', timezone: 'Asia/Novosibirsk' },

  // Asia/Krasnoyarsk (UTC+7)
  { id: 'krasnoyarsk', name: 'Красноярск', slug: 'krasnoyarsk', timezone: 'Asia/Krasnoyarsk' },

  // Asia/Irkutsk (UTC+8)
  { id: 'irkutsk', name: 'Иркутск', slug: 'irkutsk', timezone: 'Asia/Irkutsk' },

  // Asia/Yakutsk (UTC+9)
  { id: 'yakutsk', name: 'Якутск', slug: 'yakutsk', timezone: 'Asia/Yakutsk' },
  { id: 'chita', name: 'Чита', slug: 'chita', timezone: 'Asia/Yakutsk' },

  // Asia/Vladivostok (UTC+10)
  { id: 'vladivostok', name: 'Владивосток', slug: 'vladivostok', timezone: 'Asia/Vladivostok' },
  { id: 'khabarovsk', name: 'Хабаровск', slug: 'khabarovsk', timezone: 'Asia/Vladivostok' },

  // Asia/Kamchatka (UTC+12)
  { id: 'kamchatka', name: 'Петропавловск-Камчатский', slug: 'petropavlovsk-kamchatsky', timezone: 'Asia/Kamchatka' },
]

/** Найти город по name, вернуть timezone (или дефолт Europe/Moscow) */
export function getTimezoneByCity(cityName: string): string {
  return CITIES.find((c) => c.name === cityName)?.timezone ?? 'Europe/Moscow'
}

interface CityState {
  selectedCity: City
  setCity: (city: City) => void
}

export const useCityStore = create<CityState>()(
  persist(
    (set) => ({
      selectedCity: CITIES.find((c) => c.id === 'ekaterinburg')!,
      setCity: (city) => set({ selectedCity: city }),
    }),
    { name: 'qlee-city' }
  )
)
