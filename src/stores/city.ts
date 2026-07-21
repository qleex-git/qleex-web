import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { CITY_COOKIE, CLARIFIED_COOKIE, writeCityCookieClient } from '@/lib/city-cookie'

export interface City {
  id: string
  name: string
  /**
   * `name` in the Russian prepositional case — the form that belongs after «в»
   * («в Москве», not «в Москва»). Served by the backend
   * (`CityDto.namePrepositional` / `/cities/manifest`).
   *
   * Optional because payloads cached before the field shipped won't carry it —
   * read it through {@link cityPrepositional}, never directly.
   */
  namePrepositional?: string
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
 * MUST stay in sync with the backend `GEONAME_ID_MAP` overlay in
 * `Qleex/src/main/kotlin/com/qleex/common/config/CityRegistry.kt`. Every
 * city the backend can geo-detect (i.e. has a geonames id) MUST also exist
 * here — otherwise a Tomsk visitor gets cookie `qleex_city_id=tomsk` from
 * middleware, but `findFallbackCity("tomsk")` falls back to Moscow on SSR
 * and the user sees «Похоже, вы в Москве?» despite being in Tomsk.
 *
 * Drift watchdog: if you add an entry to backend GEONAME_ID_MAP, mirror it
 * here. Long-term fix: codegen this list from backend OpenAPI / a shared
 * city manifest endpoint.
 *
 * Default in this file is **Moscow** (highest-traffic city). The previous
 * default Ekaterinburg made geo-misdetected users see "wrong city" by
 * design — Moscow minimises that mismatch since most RU traffic hits it.
 */
export const FALLBACK_CITIES: City[] = [
  // ── Top-25 (mirrors backend top-25 priority order) ─────────────────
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
  { id: 'omsk', name: 'Омск', slug: 'omsk', timezone: 'Asia/Omsk', isPopular: false },
  { id: 'krasnodar', name: 'Краснодар', slug: 'krasnodar', timezone: 'Europe/Moscow', isPopular: true },
  { id: 'voronezh', name: 'Воронеж', slug: 'voronezh', timezone: 'Europe/Moscow', isPopular: false },
  { id: 'perm', name: 'Пермь', slug: 'perm', timezone: 'Asia/Yekaterinburg', isPopular: true },
  { id: 'volgograd', name: 'Волгоград', slug: 'volgograd', timezone: 'Europe/Moscow', isPopular: false },
  { id: 'tyumen', name: 'Тюмень', slug: 'tyumen', timezone: 'Asia/Yekaterinburg', isPopular: false },
  { id: 'krasnoyarsk', name: 'Красноярск', slug: 'krasnoyarsk', timezone: 'Asia/Krasnoyarsk', isPopular: true },
  { id: 'barnaul', name: 'Барнаул', slug: 'barnaul', timezone: 'Asia/Barnaul', isPopular: false },
  { id: 'tolyatti', name: 'Тольятти', slug: 'tolyatti', timezone: 'Europe/Samara', isPopular: false },
  { id: 'saratov', name: 'Саратов', slug: 'saratov', timezone: 'Europe/Moscow', isPopular: false },
  { id: 'orenburg', name: 'Оренбург', slug: 'orenburg', timezone: 'Asia/Yekaterinburg', isPopular: false },
  { id: 'izhevsk', name: 'Ижевск', slug: 'izhevsk', timezone: 'Europe/Samara', isPopular: false },
  { id: 'ulyanovsk', name: 'Ульяновск', slug: 'ulyanovsk', timezone: 'Europe/Samara', isPopular: false },
  { id: 'tomsk', name: 'Томск', slug: 'tomsk', timezone: 'Asia/Tomsk', isPopular: false },
  { id: 'kemerovo', name: 'Кемерово', slug: 'kemerovo', timezone: 'Asia/Novokuznetsk', isPopular: false },
  // ── Tail of GEONAME_ID_MAP (must all exist on the frontend too) ──
  { id: 'novokuznetsk', name: 'Новокузнецк', slug: 'novokuznetsk', timezone: 'Asia/Novokuznetsk', isPopular: false },
  { id: 'magnitogorsk', name: 'Магнитогорск', slug: 'magnitogorsk', timezone: 'Asia/Yekaterinburg', isPopular: false },
  { id: 'nizhny-tagil', name: 'Нижний Тагил', slug: 'nizhny-tagil', timezone: 'Asia/Yekaterinburg', isPopular: false },
  { id: 'yaroslavl', name: 'Ярославль', slug: 'yaroslavl', timezone: 'Europe/Moscow', isPopular: false },
  { id: 'surgut', name: 'Сургут', slug: 'surgut', timezone: 'Asia/Yekaterinburg', isPopular: false },
  { id: 'sochi', name: 'Сочи', slug: 'sochi', timezone: 'Europe/Moscow', isPopular: false },
  { id: 'makhachkala', name: 'Махачкала', slug: 'makhachkala', timezone: 'Europe/Moscow', isPopular: false },
  { id: 'ryazan', name: 'Рязань', slug: 'ryazan', timezone: 'Europe/Moscow', isPopular: false },
  { id: 'irkutsk', name: 'Иркутск', slug: 'irkutsk', timezone: 'Asia/Irkutsk', isPopular: false },
  { id: 'tula', name: 'Тула', slug: 'tula', timezone: 'Europe/Moscow', isPopular: false },
  { id: 'penza', name: 'Пенза', slug: 'penza', timezone: 'Europe/Moscow', isPopular: false },
  { id: 'lipetsk', name: 'Липецк', slug: 'lipetsk', timezone: 'Europe/Moscow', isPopular: false },
  { id: 'kirov', name: 'Киров', slug: 'kirov', timezone: 'Europe/Moscow', isPopular: false },
  { id: 'cheboksary', name: 'Чебоксары', slug: 'cheboksary', timezone: 'Europe/Moscow', isPopular: false },
  { id: 'kursk', name: 'Курск', slug: 'kursk', timezone: 'Europe/Moscow', isPopular: false },
  { id: 'tver', name: 'Тверь', slug: 'tver', timezone: 'Europe/Moscow', isPopular: false },
  { id: 'bryansk', name: 'Брянск', slug: 'bryansk', timezone: 'Europe/Moscow', isPopular: false },
  { id: 'ivanovo', name: 'Иваново', slug: 'ivanovo', timezone: 'Europe/Moscow', isPopular: false },
  { id: 'belgorod', name: 'Белгород', slug: 'belgorod', timezone: 'Europe/Moscow', isPopular: false },
  { id: 'vladimir', name: 'Владимир', slug: 'vladimir', timezone: 'Europe/Moscow', isPopular: false },
  { id: 'kaluga', name: 'Калуга', slug: 'kaluga', timezone: 'Europe/Moscow', isPopular: false },
  { id: 'smolensk', name: 'Смоленск', slug: 'smolensk', timezone: 'Europe/Moscow', isPopular: false },
  { id: 'murmansk', name: 'Мурманск', slug: 'murmansk', timezone: 'Europe/Moscow', isPopular: false },
  { id: 'arkhangelsk', name: 'Архангельск', slug: 'arkhangelsk', timezone: 'Europe/Moscow', isPopular: false },
  { id: 'astrakhan', name: 'Астрахань', slug: 'astrakhan', timezone: 'Europe/Samara', isPopular: false },
  { id: 'stavropol', name: 'Ставрополь', slug: 'stavropol', timezone: 'Europe/Moscow', isPopular: false },
  { id: 'khabarovsk', name: 'Хабаровск', slug: 'khabarovsk', timezone: 'Asia/Vladivostok', isPopular: false },
  { id: 'vladivostok', name: 'Владивосток', slug: 'vladivostok', timezone: 'Asia/Vladivostok', isPopular: false },
  { id: 'kaliningrad', name: 'Калининград', slug: 'kaliningrad', timezone: 'Europe/Kaliningrad', isPopular: false },
  { id: 'yakutsk', name: 'Якутск', slug: 'yakutsk', timezone: 'Asia/Yakutsk', isPopular: false },
  { id: 'chita', name: 'Чита', slug: 'chita', timezone: 'Asia/Chita', isPopular: false },
  { id: 'petropavlovsk', name: 'Петропавловск-Камчатский', slug: 'petropavlovsk-kamchatsky', timezone: 'Asia/Kamchatka', isPopular: false },
  // ── Tail-14 (mirror of the backend GEONAME_ID_MAP tail; added 2026-07-18 to
  //    close a real drift — a visitor in any of these got snapped to Moscow on
  //    SSR because findFallbackCity() couldn't resolve the cookie id). Guarded
  //    by src/stores/__tests__/fallback-cities-drift.test.ts. ──
  { id: 'tambov', name: 'Тамбов', slug: 'tambov', timezone: 'Europe/Moscow', isPopular: false },
  { id: 'kostroma', name: 'Кострома', slug: 'kostroma', timezone: 'Europe/Moscow', isPopular: false },
  { id: 'petrozavodsk', name: 'Петрозаводск', slug: 'petrozavodsk', timezone: 'Europe/Moscow', isPopular: false },
  { id: 'veliky-novgorod', name: 'Великий Новгород', slug: 'veliky-novgorod', timezone: 'Europe/Moscow', isPopular: false },
  { id: 'pskov', name: 'Псков', slug: 'pskov', timezone: 'Europe/Moscow', isPopular: false },
  { id: 'vologda', name: 'Вологда', slug: 'vologda', timezone: 'Europe/Moscow', isPopular: false },
  { id: 'saransk', name: 'Саранск', slug: 'saransk', timezone: 'Europe/Moscow', isPopular: false },
  { id: 'yoshkar-ola', name: 'Йошкар-Ола', slug: 'yoshkar-ola', timezone: 'Europe/Moscow', isPopular: false },
  { id: 'simferopol', name: 'Симферополь', slug: 'simferopol', timezone: 'Europe/Moscow', isPopular: false },
  { id: 'sevastopol', name: 'Севастополь', slug: 'sevastopol', timezone: 'Europe/Moscow', isPopular: false },
  { id: 'orel', name: 'Орёл', slug: 'orel', timezone: 'Europe/Moscow', isPopular: false },
  { id: 'novorossiysk', name: 'Новороссийск', slug: 'novorossiysk', timezone: 'Europe/Moscow', isPopular: false },
  { id: 'kurgan', name: 'Курган', slug: 'kurgan', timezone: 'Asia/Yekaterinburg', isPopular: false },
  { id: 'nizhnevartovsk', name: 'Нижневартовск', slug: 'nizhnevartovsk', timezone: 'Asia/Yekaterinburg', isPopular: false },
]

/**
 * SSR/offline mirror of the backend prepositional-case overlay
 * (`CityPrepositionalNames` in
 * `Qleex/src/main/kotlin/com/qleex/common/config/CityRegistry.kt`).
 *
 * The backend is the SOURCE OF TRUTH — anything rendered from a live
 * `/cities` payload uses `City.namePrepositional`. This map only serves the
 * bootstrap path (`FALLBACK_CITIES`, which is what the SEO landings render
 * from) and payloads cached before the field shipped.
 *
 * Drift guard: `src/stores/__tests__/city.prepositional.test.ts` fails when a
 * `FALLBACK_CITIES` entry has no form here. Keep the two files in lockstep the
 * same way `backend-city-ids.json` is kept.
 */
export const CITY_PREPOSITIONAL: Record<string, string> = {
  moscow: 'Москве',
  spb: 'Санкт-Петербурге',
  novosibirsk: 'Новосибирске',
  ekaterinburg: 'Екатеринбурге',
  kazan: 'Казани',
  'nizhny-novgorod': 'Нижнем Новгороде',
  chelyabinsk: 'Челябинске',
  samara: 'Самаре',
  ufa: 'Уфе',
  rostov: 'Ростове-на-Дону',
  omsk: 'Омске',
  krasnodar: 'Краснодаре',
  voronezh: 'Воронеже',
  perm: 'Перми',
  volgograd: 'Волгограде',
  tyumen: 'Тюмени',
  krasnoyarsk: 'Красноярске',
  barnaul: 'Барнауле',
  tolyatti: 'Тольятти', // indeclinable
  saratov: 'Саратове',
  orenburg: 'Оренбурге',
  izhevsk: 'Ижевске',
  ulyanovsk: 'Ульяновске',
  tomsk: 'Томске',
  kemerovo: 'Кемерове', // literary norm declines -ово (gramota.ru)
  novokuznetsk: 'Новокузнецке',
  magnitogorsk: 'Магнитогорске',
  'nizhny-tagil': 'Нижнем Тагиле',
  yaroslavl: 'Ярославле',
  surgut: 'Сургуте',
  sochi: 'Сочи', // indeclinable
  makhachkala: 'Махачкале',
  ryazan: 'Рязани',
  irkutsk: 'Иркутске',
  tula: 'Туле',
  penza: 'Пензе',
  lipetsk: 'Липецке',
  kirov: 'Кирове',
  cheboksary: 'Чебоксарах',
  kursk: 'Курске',
  tver: 'Твери',
  bryansk: 'Брянске',
  ivanovo: 'Иванове', // literary norm declines -ово (gramota.ru)
  belgorod: 'Белгороде',
  vladimir: 'Владимире',
  kaluga: 'Калуге',
  smolensk: 'Смоленске',
  murmansk: 'Мурманске',
  arkhangelsk: 'Архангельске',
  astrakhan: 'Астрахани',
  stavropol: 'Ставрополе',
  khabarovsk: 'Хабаровске',
  vladivostok: 'Владивостоке',
  kaliningrad: 'Калининграде',
  yakutsk: 'Якутске',
  chita: 'Чите',
  petropavlovsk: 'Петропавловске-Камчатском',
  tambov: 'Тамбове',
  kostroma: 'Костроме',
  petrozavodsk: 'Петрозаводске',
  'veliky-novgorod': 'Великом Новгороде',
  pskov: 'Пскове',
  vologda: 'Вологде',
  saransk: 'Саранске',
  'yoshkar-ola': 'Йошкар-Оле',
  simferopol: 'Симферополе',
  sevastopol: 'Севастополе',
  orel: 'Орле', // Орёл: ё drops, е is fluent
  novorossiysk: 'Новороссийске',
  kurgan: 'Кургане',
  nizhnevartovsk: 'Нижневартовске',
}

/**
 * The city name to put after «в». Backend field first, local mirror second,
 * nominative last.
 *
 * The last fallback is grammatically wrong for an unmapped city, and that is
 * the intended trade: a landing page reading «в Урюпинск» is a copy defect;
 * one reading «в » or throwing is an outage.
 */
export function cityPrepositional(city: CityNamed): string {
  return city.namePrepositional || CITY_PREPOSITIONAL[city.id] || city.name
}

/**
 * The minimum a caller must hold to render a city name — deliberately narrower
 * than {@link City} so SEO copy helpers accept SSR route params and test
 * fixtures without dragging `timezone` along.
 */
export type CityNamed = Pick<City, 'id' | 'name' | 'namePrepositional'>

/**
 * Resolve a URL/profile city token (id | slug | name) to its prepositional
 * form. Unknown tokens come back verbatim — same contract as
 * {@link resolveCityName}.
 */
export function resolveCityPrepositional(token: string | null | undefined): string | undefined {
  if (!token) return undefined
  const city = findCityByToken(token)
  return city ? cityPrepositional(city) : token
}

/** Default = Moscow (highest-traffic, lowest UX cost on misdetection). */
// Wave 11a — FALLBACK_CITIES is a non-empty constant list (Moscow first).
export const DEFAULT_CITY: City = FALLBACK_CITIES[0]!

/** Lookup helper used by SSR bootstrap path. Returns DEFAULT_CITY for unknown ids. */
export function findFallbackCity(id: string | null | undefined): City {
  if (!id) return DEFAULT_CITY
  return FALLBACK_CITIES.find((c) => c.id === id) ?? DEFAULT_CITY
}

/**
 * Resolve a URL city token to a known {@link City}. The token may be a city
 * `id` (e.g. `ekaterinburg`), a `slug` (e.g. `rostov-na-donu`) or the display
 * `name` — historically links used `selectedCity.id`, while the catalog now
 * writes `slug`. Returns `undefined` (not Moscow) for unknown tokens so callers
 * can choose their own fallback instead of silently snapping to the default.
 */
export function findCityByToken(token: string | null | undefined): City | undefined {
  if (!token) return undefined
  const lower = token.toLowerCase()
  return FALLBACK_CITIES.find(
    (c) => c.id === token || c.slug === token || c.name.toLowerCase() === lower,
  )
}

/**
 * Resolve a URL city token (id | slug | name) to the **backend** city NAME —
 * the value `/api/v1/public/masters?city=` matches against (`LOWER(mp.city)`).
 * Unknown tokens are returned verbatim (the backend simply finds no supply)
 * rather than coerced to Moscow.
 */
export function resolveCityName(token: string | null | undefined): string | undefined {
  if (!token) return undefined
  return findCityByToken(token)?.name ?? token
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

/** Max number of recent cities kept in the persisted memory (most-recent-first). */
export const MAX_RECENT_CITIES = 5

/**
 * Pure helper: prepend `id` to `ids`, deduping any existing occurrence, and cap
 * at {@link MAX_RECENT_CITIES}. Most-recent-first. Never mutates the input.
 */
export function pushRecentCityId(ids: string[], id: string): string[] {
  return [id, ...ids.filter((x) => x !== id)].slice(0, MAX_RECENT_CITIES)
}

/**
 * Map a list of recent city ids → known {@link City} objects via the same
 * {@link findCityByToken}/{@link FALLBACK_CITIES} lookup the rest of the app
 * uses. Unknown ids are skipped. Pure — order is preserved.
 */
export function resolveRecentCities(ids: string[]): City[] {
  const out: City[] = []
  for (const id of ids) {
    const city = findCityByToken(id)
    if (city) out.push(city)
  }
  return out
}

interface CityState {
  selectedCity: City
  /**
   * Recently picked city ids, most-recent-first, deduped, capped at
   * {@link MAX_RECENT_CITIES}. Surfaced at the top of the city picker for
   * one-tap re-selection (Ozon/Avito/hh.ru pattern). Resolve to `City`
   * objects via {@link resolveRecentCities}.
   */
  recentCityIds: string[]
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
   *
   * @param explicit when true, marks the selection as user-confirmed
   *                 (`isInferred=false`). Set this when the SSR cookie
   *                 carries `qleex_city_clarified=TRUE`, indicating the
   *                 user explicitly confirmed in a previous session even
   *                 if localStorage was cleared.
   */
  setInitialCity: (city: City, explicit?: boolean) => void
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
      recentCityIds: [],
      isInferred: true,
      setInitialCity: (city, explicit = false) => {
        // Only reset if user hasn't made an explicit pick THIS session.
        // `explicit=true` (driven by qleex_city_clarified=TRUE cookie) reflects
        // a user's prior-session confirmation that survived localStorage wipe.
        if (!get().isInferred) return
        set({ selectedCity: city, isInferred: !explicit })
      },
      setCity: (city) => {
        set((state) => ({
          selectedCity: city,
          isInferred: false,
          // Remember the last few explicitly-picked cities (most-recent-first).
          recentCityIds: pushRecentCityId(state.recentCityIds, city.id),
        }))
        // Mirror to cookie so SSR on next visit reads the explicit choice
        // without going through GeoIP again. Browsers persist the flag
        // independently from localStorage in case localStorage is disabled.
        // Single source of truth for cookie attribs: writeCityCookieClient.
        writeCityCookieClient(CITY_COOKIE, city.id)
        writeCityCookieClient(CLARIFIED_COOKIE, 'TRUE')
      },
    }),
    {
      name: 'qleex-city',
      // Bump when the persisted shape changes so stale payloads from older clients
      // don't silently rehydrate into an invalid state (e.g. missing `timezone`).
      version: 3,
      // Explicit field pick (re-audit N22): the previous `{...fallback,
      // ...p.selectedCity}` spread let ANY field in the persisted payload
      // rehydrate, including stale or hostile keys that a future deserializer
      // might trust. Picking known City fields by name makes the storage
      // contract explicit and prunes unknown keys on read.
      migrate: (persisted: unknown) => {
        const p = persisted as {
          selectedCity?: Partial<City>
          isInferred?: boolean
          recentCityIds?: unknown
        } | null
        const fallback = DEFAULT_CITY
        // v3 — recentCityIds. Absent on v2 payloads → `[]`. When present,
        // validate it's an array of strings (drop non-string entries) and cap
        // at MAX_RECENT_CITIES, mirroring the same defensive posture as the
        // City field-whitelisting below.
        const recentCityIds = Array.isArray(p?.recentCityIds)
          ? p.recentCityIds.filter((x): x is string => typeof x === 'string').slice(0, MAX_RECENT_CITIES)
          : []
        const saved = p?.selectedCity
        if (!saved?.id || !saved.timezone || !saved.name || !saved.slug) {
          return { selectedCity: fallback, isInferred: true, recentCityIds } as CityState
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
        return { selectedCity: picked, isInferred, recentCityIds } as CityState
      },
    },
  ),
)
