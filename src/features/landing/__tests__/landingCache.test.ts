/**
 * Кэш ДАННЫХ посадочных (`@/lib/api/landing-cache`).
 *
 * Рендер посадочных остаётся динамическим (`publicFetch` ходит `no-store`,
 * `isIndexableHost()` читает `headers()`), поэтому ISR недоступен — кэшируется
 * не разметка, а производные данные. Отсюда три вещи, за которыми следит этот
 * файл, и все три — про КОРРЕКТНОСТЬ, а не про производительность:
 *
 * 1. Ключ включает ВСЁ, что меняет результат (slug города, ИМЯ города,
 *    категория). Промах здесь = выдача мастеров одного города под ключом
 *    другого — худший из возможных исходов, и ровно такой баг уже ловили.
 * 2. Неудача апстрима НЕ кэшируется и НЕ ломает страницу: `masters === null`
 *    отдаётся наверх как сегодня, а не замораживается на TTL.
 * 3. Теги предсказуемы — будущий ревалидационный хук должен уметь сбить
 *    город/категорию/пару, не зная деталей реализации.
 *
 * `unstable_cache` подменён Map-реализацией с ТОЙ ЖЕ семантикой ключа
 * (`keyParts` + аргументы): настоящий требует Next-рантайма, а проверять надо
 * нашу композицию ключа, а не чужую реализацию LRU.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'

interface CacheRecord {
  keyParts: string[]
  revalidate?: number | false
  tags?: string[]
}

const store = new Map<string, unknown>()
const registered: CacheRecord[] = []

vi.mock('next/cache', () => ({
  unstable_cache: (
    fn: (...a: unknown[]) => Promise<unknown>,
    keyParts: string[],
    opts: { revalidate?: number | false; tags?: string[] } = {},
  ) => {
    registered.push({ keyParts, revalidate: opts.revalidate, tags: opts.tags })
    return async (...args: unknown[]) => {
      const key = JSON.stringify([keyParts, args])
      if (store.has(key)) return store.get(key)
      const value = await fn(...args)
      store.set(key, value)
      return value
    }
  },
}))

const publicFetch = vi.fn()
vi.mock('@/lib/server/public-api', () => ({ publicFetch }))

const {
  fetchLandingData,
  landingCatalogPath,
  landingCacheKeyParts,
  landingCacheTags,
  LANDING_CACHE_TTL_SECONDS,
} = await import('@/lib/api/landing-cache')

const SUMMARY = {
  city: { id: 'moscow', name: 'Москва', slug: 'moscow' },
  category: { id: 'MANICURE', name: 'Ногти', order: 1 },
  masterCount: 12,
  serviceCount: 48,
  priceFromRubles: 1500,
  priceMedianRubles: 2400,
  avgRating: 4.8,
  reviewCount: 120,
  topServices: [],
  completedBookingCount: 340,
  hasSupply: true,
}

/** Живой апстрим: каталог отдаёт мастеров, агрегат — валидное тело. */
function upstreamOk() {
  publicFetch.mockImplementation(async (path: string) =>
    path.startsWith('/landings/summary')
      ? SUMMARY
      : [{ id: 'id-1', displayName: 'Анна', slug: 'anna', city: 'Москва', services: [] }],
  )
}

beforeEach(() => {
  store.clear()
  registered.length = 0
  publicFetch.mockReset()
})

/* ── Композиция ключа ─────────────────────────────────────────── */

describe('ключ кэша посадочной', () => {
  it('различает города при ОДНОЙ категории', () => {
    const moscow = landingCacheKeyParts({ citySlug: 'moscow', cityName: 'Москва', category: 'MANICURE' })
    const spb = landingCacheKeyParts({ citySlug: 'spb', cityName: 'Санкт-Петербург', category: 'MANICURE' })
    expect(moscow).not.toEqual(spb)
  })

  it('различает категории при ОДНОМ городе', () => {
    const nails = landingCacheKeyParts({ citySlug: 'moscow', cityName: 'Москва', category: 'MANICURE' })
    const hair = landingCacheKeyParts({ citySlug: 'moscow', cityName: 'Москва', category: 'HAIRCUTS' })
    expect(nails).not.toEqual(hair)
  })

  it('различает «город без категории» и «категория без города»', () => {
    const cityOnly = landingCacheKeyParts({ citySlug: 'moscow', cityName: 'Москва' })
    const categoryOnly = landingCacheKeyParts({ category: 'MANICURE' })
    expect(cityOnly).not.toEqual(categoryOnly)
    expect(cityOnly).not.toEqual(landingCacheKeyParts({ citySlug: 'moscow', cityName: 'Москва', category: 'MANICURE' }))
  })

  it('ИМЯ города входит в ключ отдельно от слага (каталог фильтрует по имени)', () => {
    // Один и тот же слаг с разным именем — разные выдачи каталога, значит
    // разные записи кэша. Слаг ушёл в агрегат, имя — в каталог.
    const a = landingCacheKeyParts({ citySlug: 'moscow', cityName: 'Москва' })
    const b = landingCacheKeyParts({ citySlug: 'moscow', cityName: 'Moscow' })
    expect(a).not.toEqual(b)
  })

  it('одинаковая область — побайтово одинаковый ключ', () => {
    expect(landingCacheKeyParts({ citySlug: 'moscow', cityName: 'Москва', category: 'MANICURE' })).toEqual(
      landingCacheKeyParts({ citySlug: 'moscow', cityName: 'Москва', category: 'MANICURE' }),
    )
  })
})

/* ── Путь каталога ────────────────────────────────────────────── */

describe('путь каталога выводится из области', () => {
  it('город × категория', () => {
    expect(landingCatalogPath({ citySlug: 'moscow', cityName: 'Москва', category: 'MANICURE' })).toBe(
      `/masters?city=${encodeURIComponent('Москва')}&category=MANICURE`,
    )
  })
  it('только город', () => {
    expect(landingCatalogPath({ citySlug: 'moscow', cityName: 'Москва' })).toBe(
      `/masters?city=${encodeURIComponent('Москва')}`,
    )
  })
  it('только категория', () => {
    expect(landingCatalogPath({ category: 'MANICURE' })).toBe('/masters?category=MANICURE')
  })
})

/* ── Теги ─────────────────────────────────────────────────────── */

describe('теги ревалидации', () => {
  it('предсказуемы и покрывают город, категорию и пару', () => {
    expect(landingCacheTags({ citySlug: 'moscow', cityName: 'Москва', category: 'MANICURE' })).toEqual([
      'landing',
      'landing:city:moscow',
      'landing:category:MANICURE',
      'landing:city:moscow:category:MANICURE',
    ])
  })

  it('без города — только общий и категорийный', () => {
    expect(landingCacheTags({ category: 'MANICURE' })).toEqual(['landing', 'landing:category:MANICURE'])
  })

  it('без категории — только общий и городской', () => {
    expect(landingCacheTags({ citySlug: 'moscow', cityName: 'Москва' })).toEqual([
      'landing',
      'landing:city:moscow',
    ])
  })
})

/* ── Собственно кэширование ───────────────────────────────────── */

describe('кэширование данных посадочной', () => {
  it('два рендера ОДНОЙ области → апстрим опрошен один раз', async () => {
    upstreamOk()
    const scope = { citySlug: 'moscow', cityName: 'Москва', category: 'MANICURE' } as const

    const first = await fetchLandingData(scope)
    const second = await fetchLandingData(scope)

    // 2 запроса (каталог + агрегат) за ПЕРВЫЙ рендер и ноль за второй.
    expect(publicFetch).toHaveBeenCalledTimes(2)
    expect(second).toEqual(first)
    expect(first.masters).toHaveLength(1)
    expect(first.summary?.masterCount).toBe(12)
  })

  it('РАЗНЫЕ города → апстрим опрошен для каждого (нет протечки между городами)', async () => {
    upstreamOk()
    await fetchLandingData({ citySlug: 'moscow', cityName: 'Москва', category: 'MANICURE' })
    await fetchLandingData({ citySlug: 'spb', cityName: 'Санкт-Петербург', category: 'MANICURE' })

    expect(publicFetch).toHaveBeenCalledTimes(4)
    const paths = publicFetch.mock.calls.map((c) => c[0] as string)
    expect(paths).toContain('/landings/summary?city=moscow&category=MANICURE')
    expect(paths).toContain('/landings/summary?city=spb&category=MANICURE')
    expect(paths).toContain(`/masters?city=${encodeURIComponent('Москва')}&category=MANICURE`)
    expect(paths).toContain(`/masters?city=${encodeURIComponent('Санкт-Петербург')}&category=MANICURE`)
  })

  it('РАЗНЫЕ категории в одном городе → тоже разные записи', async () => {
    upstreamOk()
    await fetchLandingData({ citySlug: 'moscow', cityName: 'Москва', category: 'MANICURE' })
    await fetchLandingData({ citySlug: 'moscow', cityName: 'Москва', category: 'HAIRCUTS' })
    expect(publicFetch).toHaveBeenCalledTimes(4)
  })

  it('TTL и теги переданы в кэш-примитив', async () => {
    upstreamOk()
    await fetchLandingData({ citySlug: 'moscow', cityName: 'Москва', category: 'MANICURE' })
    const rec = registered.at(-1)!
    expect(rec.revalidate).toBe(LANDING_CACHE_TTL_SECONDS)
    expect(rec.tags).toEqual([
      'landing',
      'landing:city:moscow',
      'landing:category:MANICURE',
      'landing:city:moscow:category:MANICURE',
    ])
  })
})

/* ── Деградация ───────────────────────────────────────────────── */

describe('деградация вместо поломки', () => {
  it('каталог лёг → { masters: null }, без исключения', async () => {
    publicFetch.mockResolvedValue(null)
    const data = await fetchLandingData({ citySlug: 'moscow', cityName: 'Москва' })
    expect(data).toEqual({ masters: null, summary: null })
  })

  it('неудача НЕ кэшируется — следующий запрос снова идёт в апстрим и уже успешен', async () => {
    publicFetch.mockResolvedValue(null)
    const scope = { citySlug: 'moscow', cityName: 'Москва' } as const
    expect((await fetchLandingData(scope)).masters).toBeNull()

    upstreamOk()
    const recovered = await fetchLandingData(scope)
    expect(recovered.masters).toHaveLength(1)
  })

  it('падение самого кэш-примитива → страница получает нули, а не исключение', async () => {
    publicFetch.mockRejectedValue(new Error('boom'))
    await expect(fetchLandingData({ category: 'MANICURE' })).resolves.toEqual({
      masters: null,
      summary: null,
    })
  })

  it('агрегат лёг, каталог жив → страница получает список и summary=null', async () => {
    publicFetch.mockImplementation(async (path: string) =>
      path.startsWith('/landings/summary')
        ? null
        : [{ id: 'id-1', displayName: 'Анна', slug: 'anna', city: 'Москва', services: [] }],
    )
    const data = await fetchLandingData({ citySlug: 'moscow', cityName: 'Москва' })
    expect(data.masters).toHaveLength(1)
    expect(data.summary).toBeNull()
  })
})
