/**
 * Клиент агрегата посадочных. Две вещи, ради которых он существует:
 * правильный путь (слаг города, а не имя; enum-имя категории) и ЖЁСТКАЯ
 * деградация в `null` на всём, что не является валидным ответом.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'

const publicFetch = vi.fn()
vi.mock('@/lib/server/public-api', () => ({ publicFetch }))

const { fetchLandingSummary, landingSummaryPath, parseLandingSummary } = await import(
  '../landing-summary'
)

const VALID = {
  city: { id: 'moscow', name: 'Москва', slug: 'moscow' },
  category: { id: 'MANICURE', name: 'Ногти', order: 1 },
  masterCount: 12,
  serviceCount: 48,
  priceFromRubles: 1500,
  priceMedianRubles: 2400,
  avgRating: 4.8,
  reviewCount: 120,
  topServices: [{ name: '  Маникюр  ', masterCount: 9, priceFromRubles: 1500 }],
  completedBookingCount: 418,
  hasSupply: true,
}

beforeEach(() => publicFetch.mockReset())

describe('путь запроса', () => {
  it('обе координаты посадочной', () => {
    expect(landingSummaryPath({ citySlug: 'spb', category: 'MANICURE' })).toBe(
      '/landings/summary?city=spb&category=MANICURE',
    )
  })

  it('только город / только категория / общероссийская', () => {
    expect(landingSummaryPath({ citySlug: 'sochi' })).toBe('/landings/summary?city=sochi')
    expect(landingSummaryPath({ category: 'MAKEUP' })).toBe('/landings/summary?category=MAKEUP')
    expect(landingSummaryPath({})).toBe('/landings/summary')
  })
})

describe('разбор ответа', () => {
  it('валидный ответ проходит, имя услуги обрезается', () => {
    const parsed = parseLandingSummary(VALID)
    expect(parsed?.masterCount).toBe(12)
    expect(parsed?.topServices[0]?.name).toBe('Маникюр')
  })

  it('нулевое предложение — валидный ответ, а не ошибка', () => {
    const parsed = parseLandingSummary({
      ...VALID,
      masterCount: 0,
      serviceCount: 0,
      priceFromRubles: null,
      priceMedianRubles: null,
      avgRating: null,
      reviewCount: 0,
      topServices: [],
      hasSupply: false,
    })
    expect(parsed).not.toBeNull()
    expect(parsed?.hasSupply).toBe(false)
  })

  it.each([
    ['не объект', 'oops'],
    ['null', null],
    ['нет masterCount', { ...VALID, masterCount: undefined }],
    ['masterCount строкой', { ...VALID, masterCount: '12' }],
    ['цена строкой', { ...VALID, priceFromRubles: '1500' }],
    ['hasSupply не boolean', { ...VALID, hasSupply: 'true' }],
    ['topServices не массив', { ...VALID, topServices: {} }],
    ['услуга без имени', { ...VALID, topServices: [{ masterCount: 1, priceFromRubles: null }] }],
    ['услуга с NaN-ценой', { ...VALID, topServices: [{ name: 'x', masterCount: 1, priceFromRubles: NaN }] }],
    ['записи строкой', { ...VALID, completedBookingCount: '418' }],
    ['записи NaN', { ...VALID, completedBookingCount: NaN }],
    ['нет ключа записей вовсе', { ...VALID, completedBookingCount: undefined }],
  ])('битый ответ (%s) → null', (_label, raw) => {
    expect(parseLandingSummary(raw)).toBeNull()
  })

  // `null` здесь — не отсутствие данных, а РЕШЕНИЕ бэкенда не раскрывать
  // цифру (выборка слишком тонкая, счётчик стал бы объёмом одного мастера).
  // Валидное значение, не повод отбросить весь агрегат.
  it('нераскрытый счётчик записей (null) — валидное значение', () => {
    const parsed = parseLandingSummary({ ...VALID, completedBookingCount: null })
    expect(parsed).not.toBeNull()
    expect(parsed?.completedBookingCount).toBeNull()
  })

  it('честный ноль проходит и остаётся нулём', () => {
    expect(parseLandingSummary({ ...VALID, completedBookingCount: 0 })?.completedBookingCount).toBe(0)
  })
})

describe('деградация', () => {
  it('publicFetch вернул null (404/5xx/таймаут) → null, без броска', async () => {
    publicFetch.mockResolvedValue(null)
    await expect(fetchLandingSummary({ citySlug: 'moscow' })).resolves.toBeNull()
  })

  it('publicFetch вернул мусор → null', async () => {
    publicFetch.mockResolvedValue({ oops: true })
    await expect(fetchLandingSummary({ citySlug: 'moscow' })).resolves.toBeNull()
  })

  it('успех → разобранный агрегат', async () => {
    publicFetch.mockResolvedValue(VALID)
    const s = await fetchLandingSummary({ citySlug: 'moscow', category: 'MANICURE' })
    expect(s?.masterCount).toBe(12)
    expect(publicFetch).toHaveBeenCalledWith('/landings/summary?city=moscow&category=MANICURE')
  })
})
