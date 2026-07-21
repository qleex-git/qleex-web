/**
 * Проводка САМОЙ посадочной (`app/[citySlug]/[categorySlug]/page.tsx`), а не
 * только презентационного компонента: серверный компонент выполняется целиком
 * (оба фетча, гейт, сборка пропсов) и рендерится в HTML.
 *
 * Что это ловит, чего не ловит тест компонента:
 * - агрегат запрашивается по СЛАГУ города (`moscow`), а каталог — по ИМЕНИ
 *   («Москва»); перепутать их — самый дешёвый способ получить вечный 404 на
 *   обогащении и не заметить этого (страница-то отрендерится);
 * - оба фетча идут ПАРАЛЛЕЛЬНО, а не водопадом;
 * - падение обогащения не мешает странице отрендериться со всеми карточками;
 * - кэш ДАННЫХ (`@/lib/api/landing-cache`) реально схлопывает повторный рендер
 *   той же области в ноль запросов и НЕ схлопывает разные области.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { formatRubles } from '../landingContent'

vi.mock('@/lib/analytics', () => ({ track: vi.fn(), trackEvent: vi.fn() }))
vi.mock('@/lib/seo/host-gate', () => ({ isIndexableHost: async () => true }))

/**
 * `unstable_cache` подменён Map-реализацией с той же семантикой ключа
 * (`keyParts` + аргументы): настоящий требует Next-рантайма и вне его бросает,
 * а проверять надо НАШУ композицию ключа. Хранилище чистится между тестами,
 * чтобы каждый начинался с холодного кэша.
 */
const cacheStore = new Map<string, unknown>()
vi.mock('next/cache', () => ({
  unstable_cache:
    (fn: (...a: unknown[]) => Promise<unknown>, keyParts: string[]) =>
    async (...args: unknown[]) => {
      const key = JSON.stringify([keyParts, args])
      if (cacheStore.has(key)) return cacheStore.get(key)
      const value = await fn(...args)
      cacheStore.set(key, value)
      return value
    },
}))

const publicFetch = vi.fn()
vi.mock('@/lib/server/public-api', () => ({ publicFetch }))

const { default: CityCategoryLandingPage, generateMetadata } = await import(
  '@/app/[citySlug]/[categorySlug]/page'
)

const MASTERS = [
  { id: 'id-1', displayName: 'Анна Ноготкова', slug: 'anna-nogotkova', city: 'Москва', services: [] },
]

const SUMMARY = {
  city: { id: 'moscow', name: 'Москва', slug: 'moscow' },
  category: { id: 'MANICURE', name: 'Маникюр', order: 3 },
  masterCount: 12,
  serviceCount: 48,
  priceFromRubles: 1500,
  priceMedianRubles: 2400,
  avgRating: 4.8,
  reviewCount: 120,
  topServices: [{ name: 'Маникюр с покрытием', masterCount: 9, priceFromRubles: 1500 }],
  completedBookingCount: 340,
  hasSupply: true,
}

/** Задержка на каталоге: при водопаде агрегат стартовал бы ПОСЛЕ неё. */
function route({ summary }: { summary: unknown }) {
  const startedAt: Record<string, number> = {}
  publicFetch.mockImplementation(async (path?: string) => {
    // Клиентское поддерево каталога при SSR тоже дёргает этот модуль — нас
    // интересуют только два серверных запроса самой посадочной.
    if (typeof path !== 'string') return null
    startedAt[path.startsWith('/masters') ? 'masters' : 'summary'] = performance.now()
    if (path.startsWith('/masters')) {
      await new Promise((r) => setTimeout(r, 25))
      return MASTERS
    }
    return summary
  })
  return startedAt
}

async function ssr(citySlug = 'moscow', categorySlug = 'manicure'): Promise<string> {
  const el = await CityCategoryLandingPage({
    params: Promise.resolve({ citySlug, categorySlug }),
  })
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return renderToStaticMarkup(<QueryClientProvider client={qc}>{el}</QueryClientProvider>)
}

/** Только СЕРВЕРНЫЕ запросы посадочной: клиентское поддерево тоже дёргает мок. */
function serverPaths(): string[] {
  return publicFetch.mock.calls
    .map((c) => c[0])
    .filter((p): p is string => typeof p === 'string')
}

beforeEach(() => {
  publicFetch.mockReset()
  cacheStore.clear()
})

describe('проводка посадочной город × услуга', () => {
  it('агрегат запрашивается по слагу города, каталог — по имени', async () => {
    route({ summary: SUMMARY })
    await ssr()
    const paths = publicFetch.mock.calls.map((c) => c[0] as string)
    expect(paths).toContain('/landings/summary?city=moscow&category=MANICURE')
    expect(paths.some((p) => p.startsWith('/masters?city=%D0%9C'))).toBe(true)
  })

  it('фетчи параллельны — агрегат не ждёт каталог', async () => {
    const startedAt = route({ summary: SUMMARY })
    await ssr()
    expect(Math.abs(startedAt.summary! - startedAt.masters!)).toBeLessThan(20)
  })

  it('реальные числа и под-услуги в серверном HTML', async () => {
    route({ summary: SUMMARY })
    const html = await ssr()
    expect(html).toContain('12 мастеров')
    // через formatRubles — в сумме НЕРАЗРЫВНЫЕ пробелы, литерал их бы не поймал
    expect(html).toContain(`от ${formatRubles(1500)}`)
    expect(html).toContain('Маникюр с покрытием')
    expect(html).toContain('ld-landing-service')
    // SSR-каркас не пострадал
    expect(html).toContain('Анна Ноготкова')
    expect(html).toContain('ld-itemlist-masters')
    expect(html).toContain('ld-breadcrumb')
    expect(html).toContain('ld-faq')
  })

  it('обогащение недоступно (5xx → publicFetch отдал null) — страница целая, цифр нет', async () => {
    route({ summary: null })
    const html = await ssr()
    expect(html).toContain('Анна Ноготкова')
    expect(html).toContain('ld-itemlist-masters')
    expect(html).toContain('Частые вопросы')
    expect(html).not.toContain('landing-facts')
    expect(html).not.toContain('₽')
  })

  it('обогащение отдало мусор — тоже деградация, а не «undefined ₽»', async () => {
    route({ summary: { masterCount: 'много' } })
    const html = await ssr()
    expect(html).toContain('Анна Ноготкова')
    expect(html).not.toContain('undefined')
    expect(html).not.toContain('landing-facts')
  })
})

/**
 * Кэш ДАННЫХ на уровне маршрута. Рендер остаётся динамическим (ISR недоступен:
 * `publicFetch` — `no-store`, `isIndexableHost` читает `headers()`), поэтому
 * доказывать надо ровно одно: краулерный залп по одному URL перестаёт доезжать
 * до БД, а залп по РАЗНЫМ URL по-прежнему доезжает — каждый за своими данными.
 */
describe('кэш данных посадочной на уровне маршрута', () => {
  it('второй рендер той же области не ходит в бэкенд', async () => {
    route({ summary: SUMMARY })

    const first = await ssr()
    const afterFirst = serverPaths().filter((p) => p.startsWith('/masters') || p.startsWith('/landings')).length
    const second = await ssr()
    const afterSecond = serverPaths().filter((p) => p.startsWith('/masters') || p.startsWith('/landings')).length

    expect(afterSecond).toBe(afterFirst)
    // и разметка идентична — кэш отдал то же самое, а не «почти то же»
    expect(second).toBe(first)
  })

  it('generateMetadata и страница делят ОДНУ запись кэша', async () => {
    route({ summary: SUMMARY })

    const meta = await generateMetadata({
      params: Promise.resolve({ citySlug: 'moscow', categorySlug: 'manicure' }),
    })
    const afterMeta = serverPaths().length
    await ssr()

    expect(meta.robots).toBeUndefined() // непустая выдача → индексируем
    // метаданные уже прогрели кэш: рендер не добавил серверных запросов
    expect(serverPaths().filter((p) => p.startsWith('/landings')).length).toBe(
      serverPaths().slice(0, afterMeta).filter((p) => p.startsWith('/landings')).length,
    )
  })

  it('ДРУГОЙ город той же категории не читает чужую запись', async () => {
    route({ summary: SUMMARY })
    await ssr('moscow', 'manicure')
    await ssr('spb', 'manicure')

    const paths = serverPaths()
    expect(paths).toContain('/landings/summary?city=moscow&category=MANICURE')
    expect(paths).toContain('/landings/summary?city=spb&category=MANICURE')
  })

  it('ДРУГАЯ категория в том же городе не читает чужую запись', async () => {
    route({ summary: SUMMARY })
    await ssr('moscow', 'manicure')
    await ssr('moscow', 'haircuts')

    const paths = serverPaths()
    expect(paths).toContain('/landings/summary?city=moscow&category=MANICURE')
    expect(paths).toContain('/landings/summary?city=moscow&category=HAIRCUTS')
  })

  it('каталог лёг → страница целая, и НЕУДАЧА НЕ ЗАМОРОЖЕНА в кэше', async () => {
    publicFetch.mockResolvedValue(null)
    const broken = await ssr()
    expect(broken).not.toContain('Анна Ноготкова')
    expect(broken).not.toContain('landing-facts')

    // апстрим ожил — следующий рендер обязан его увидеть, а не отдать пустоту
    route({ summary: SUMMARY })
    const healed = await ssr()
    expect(healed).toContain('Анна Ноготкова')
    expect(healed).toContain('landing-facts')
  })
})
