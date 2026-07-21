import { publicFetch } from '@/lib/server/public-api'
import type { ServiceCategory } from '@/types/api'

/**
 * Клиент публичного агрегата SEO-посадочных
 * (`GET /api/v1/public/landings/summary`).
 *
 * СЕРВЕРНЫЙ модуль (тянет `publicFetch`, а тот — `server-only`): вызывается
 * из `page.tsx` посадочных ПАРАЛЛЕЛЬНО с фетчем каталога, чтобы обогащение не
 * превращалось в водопад. Намеренно НЕ реэкспортируется из `lib/api/index.ts`
 * — там клиентские axios-модули, и любой их импорт из браузера уронил бы
 * сборку на `server-only`.
 *
 * Контракт бэкенда (`com.qleex.seo.LandingAggregateController`):
 * - оба параметра опциональны, их комбинация выбирает форму посадочной;
 * - `city` — слаг из `CityRegistry` (`moscow`, `spb`, …), НЕ имя города;
 *   неизвестный слаг → 404 (у такого URL не должно быть посадочной);
 * - `category` — имя enum `ServiceCategory`; неизвестное → 400;
 * - деньги уже в РУБЛЯХ (Int), делить ещё раз нельзя;
 * - нулевое предложение — это 200 + `hasSupply: false`, а не 404.
 *
 * Любая ошибка (404/400/5xx/таймаут) отдаётся как `null` — `publicFetch` уже
 * нормализует их, — и посадочная рендерится ровно так, как рендерилась до
 * обогащения. Обогащение НИКОГДА не является условием отрисовки страницы.
 */

export interface LandingCity {
  id: string
  name: string
  slug: string
}

export interface LandingCategory {
  /** Имя enum `ServiceCategory`. */
  id: string
  /** RU-подпись. */
  name: string
  order: number
}

export interface LandingTopService {
  name: string
  masterCount: number
  /** Рубли. `null`, если все предложения «цена по запросу». */
  priceFromRubles: number | null
}

export interface LandingSummary {
  city: LandingCity | null
  category: LandingCategory | null
  masterCount: number
  serviceCount: number
  /** «от X ₽» — рубли. `null`, когда ни одной услуги с ценой. */
  priceFromRubles: number | null
  priceMedianRubles: number | null
  /** `null`, когда ни у кого в выборке нет отзывов. НИКОГДА не 0. */
  avgRating: number | null
  reviewCount: number
  topServices: LandingTopService[]
  /**
   * Завершённые визиты в выборке за последние 90 дней (`status = COMPLETED`,
   * ни отмены, ни неявки). СКОЛЬЗЯЩЕЕ окно, а не «за всё время»: цифра должна
   * говорить о том, живёт ли платформа СЕЙЧАС.
   *
   * `null` — бэкенд отказался раскрывать (в выборке меньше трёх мастеров, и
   * счётчик стал бы объёмом работы одного узнаваемого человека). Это НЕ ошибка
   * ответа и НЕ ноль: `0` — законное публикуемое значение, `null` — «не
   * показывать». Оба обрабатываются как «чипа нет».
   */
  completedBookingCount: number | null
  hasSupply: boolean
}

export interface LandingScope {
  /** Слаг города из `CityRegistry` (совпадает со слагом `FALLBACK_CITIES`). */
  citySlug?: string
  category?: ServiceCategory
}

function isFiniteNumber(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v)
}

function isNullableNumber(v: unknown): v is number | null {
  return v === null || isFiniteNumber(v)
}

/**
 * Санитайзер ответа. Бэкенд контрактный, но посадочная — публичная страница,
 * и «частично похожий» JSON (прокси отдал HTML-заглушку, ключ переименовали)
 * не должен превращаться в `undefined ₽` в первичном HTML. Всё, что не прошло
 * проверку, деградирует в `null` — то есть в отсутствие обогащения.
 */
export function parseLandingSummary(raw: unknown): LandingSummary | null {
  if (!raw || typeof raw !== 'object') return null
  const d = raw as Record<string, unknown>

  if (!isFiniteNumber(d.masterCount) || !isFiniteNumber(d.serviceCount)) return null
  if (!isFiniteNumber(d.reviewCount)) return null
  if (typeof d.hasSupply !== 'boolean') return null
  if (!isNullableNumber(d.priceFromRubles)) return null
  if (!isNullableNumber(d.priceMedianRubles)) return null
  if (!isNullableNumber(d.avgRating)) return null
  // Отсутствие ключа — рассинхрон контракта, а не «не раскрыто»: `undefined`
  // не проходит, `null` проходит.
  if (!isNullableNumber(d.completedBookingCount)) return null
  if (!Array.isArray(d.topServices)) return null

  const topServices: LandingTopService[] = []
  for (const item of d.topServices) {
    if (!item || typeof item !== 'object') return null
    const s = item as Record<string, unknown>
    if (typeof s.name !== 'string' || !s.name.trim()) return null
    if (!isFiniteNumber(s.masterCount)) return null
    if (!isNullableNumber(s.priceFromRubles)) return null
    topServices.push({
      name: s.name.trim(),
      masterCount: s.masterCount,
      priceFromRubles: s.priceFromRubles,
    })
  }

  return {
    city: (d.city as LandingCity | null) ?? null,
    category: (d.category as LandingCategory | null) ?? null,
    masterCount: d.masterCount,
    serviceCount: d.serviceCount,
    priceFromRubles: d.priceFromRubles,
    priceMedianRubles: d.priceMedianRubles,
    avgRating: d.avgRating,
    reviewCount: d.reviewCount,
    topServices,
    completedBookingCount: d.completedBookingCount,
    hasSupply: d.hasSupply,
  }
}

/** Путь запроса — отдельно, чтобы его можно было проверить тестом без сети. */
export function landingSummaryPath({ citySlug, category }: LandingScope): string {
  const params = new URLSearchParams()
  if (citySlug) params.set('city', citySlug)
  if (category) params.set('category', category)
  const qs = params.toString()
  return qs ? `/landings/summary?${qs}` : '/landings/summary'
}

export async function fetchLandingSummary(scope: LandingScope): Promise<LandingSummary | null> {
  const raw = await publicFetch<unknown>(landingSummaryPath(scope))
  return parseLandingSummary(raw)
}
