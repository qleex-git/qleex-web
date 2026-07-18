import { describe, it, expect } from 'vitest'
import {
  CATEGORY_OPTIONS,
  SERVICE_CATEGORY_VALUES,
  VALID_CATEGORIES,
  POPULAR_SERVICES,
  getCategoryLabel,
  isServiceCategory,
  categoryHref,
  categoryToSlug,
  slugToCategory,
  suggestCategories,
} from '../categories'
import openapi from '../../openapi.json'

describe('categories — единый источник правды', () => {
  it('содержит все 12 категорий таксономии v2 в каноническом порядке', () => {
    expect(SERVICE_CATEGORY_VALUES).toEqual([
      'HAIRCUTS', 'COLORING', 'MANICURE', 'PEDICURE', 'BROWS', 'LASHES',
      'MAKEUP', 'MASSAGE', 'COSMETOLOGY', 'HAIR_REMOVAL', 'TATTOO', 'OTHER',
    ])
    expect(CATEGORY_OPTIONS).toHaveLength(12)
  })

  it('drift-guard: значения совпадают с enum бэкенда из openapi.json', () => {
    // Schema-level contract: если бэкенд добавил/переименовал значение и
    // снапшот перегенерирован, этот тест падает до любого ручного теста.
    const schemas = (openapi as { components: { schemas: Record<string, { properties?: Record<string, { enum?: string[] }> }> } }).components.schemas
    const backendEnum = schemas['MasterServiceDto']?.properties?.category?.enum
    expect(backendEnum, 'MasterServiceDto.category.enum not found in openapi.json').toBeDefined()
    expect([...backendEnum!].sort()).toEqual([...SERVICE_CATEGORY_VALUES].sort())
  })

  it('русские лейблы каноничны', () => {
    expect(getCategoryLabel('HAIRCUTS')).toBe('Стрижки')
    expect(getCategoryLabel('COLORING')).toBe('Окрашивание')
    expect(getCategoryLabel('MANICURE')).toBe('Маникюр')
    expect(getCategoryLabel('PEDICURE')).toBe('Педикюр')
    expect(getCategoryLabel('BROWS')).toBe('Брови')
    expect(getCategoryLabel('LASHES')).toBe('Ресницы')
    expect(getCategoryLabel('COSMETOLOGY')).toBe('Косметология')
    expect(getCategoryLabel('HAIR_REMOVAL')).toBe('Депиляция')
    expect(getCategoryLabel('TATTOO')).toBe('Тату и перманент')
    expect(getCategoryLabel('OTHER')).toBe('Другое')
  })

  it('«Другое» видно в публичном браузинге (продуктовое решение 2026-06-10)', () => {
    expect(CATEGORY_OPTIONS.some((o) => o.value === 'OTHER')).toBe(true)
  })

  it('isServiceCategory отбрасывает старые значения таксономии v1', () => {
    for (const old of ['HAIR', 'NAILS', 'BROWS_LASHES', 'SKINCARE']) {
      expect(isServiceCategory(old)).toBe(false)
    }
    expect(isServiceCategory('HAIRCUTS')).toBe(true)
    expect(isServiceCategory(null)).toBe(false)
    expect(isServiceCategory(undefined)).toBe(false)
  })

  it('categoryHref строит единый формат ссылок', () => {
    expect(categoryHref('MANICURE')).toBe('/masters?category=MANICURE')
    expect(categoryHref('COLORING', { citySlug: 'moscow' })).toBe('/masters?category=COLORING&city=moscow')
    const withQ = categoryHref('COLORING', { q: 'Окрашивание', citySlug: 'moscow' })
    expect(withQ).toContain('category=COLORING')
    expect(withQ).toContain(`q=${encodeURIComponent('Окрашивание')}`)
    expect(withQ).toContain('city=moscow')
  })

  it('каждая популярная услуга прибита к валидной категории', () => {
    expect(POPULAR_SERVICES).toHaveLength(20)
    for (const s of POPULAR_SERVICES) {
      expect(VALID_CATEGORIES.has(s.category), `${s.label} → ${s.category}`).toBe(true)
    }
  })
})

describe('category slug ↔ enum (контракт SEO-посадочных)', () => {
  it('categoryToSlug — lowercase enum, дефис вместо подчёркивания (SEO-токены)', () => {
    expect(categoryToSlug('MANICURE')).toBe('manicure')
    expect(categoryToSlug('HAIR_REMOVAL')).toBe('hair-removal')
    expect(categoryToSlug('OTHER')).toBe('other')
  })

  it('slugToCategory принимает и дефис (канон), и подчёркивание (легаси-диплинк)', () => {
    expect(slugToCategory('hair-removal')).toBe('HAIR_REMOVAL')
    expect(slugToCategory('hair_removal')).toBe('HAIR_REMOVAL')
  })

  it('roundtrip обратим для всех 12 категорий', () => {
    for (const value of SERVICE_CATEGORY_VALUES) {
      const slug = categoryToSlug(value)
      expect(slug).toBe(slug.toLowerCase())
      expect(slugToCategory(slug)).toBe(value)
    }
  })

  it('slugToCategory регистронезависим (диплинки/ручной ввод не 404-ят)', () => {
    expect(slugToCategory('MANICURE')).toBe('MANICURE')
    expect(slugToCategory('Manicure')).toBe('MANICURE')
    expect(slugToCategory('manicure')).toBe('MANICURE')
  })

  it('slugToCategory тянет легаси-алиасы таксономии v1', () => {
    expect(slugToCategory('hair')).toBe('HAIRCUTS')
    expect(slugToCategory('nails')).toBe('MANICURE')
    expect(slugToCategory('brows_lashes')).toBe('BROWS')
    expect(slugToCategory('skincare')).toBe('COSMETOLOGY')
  })

  it('slugToCategory → undefined на мусоре (страница уйдёт в notFound)', () => {
    expect(slugToCategory('not-a-category')).toBeUndefined()
    expect(slugToCategory('')).toBeUndefined()
    expect(slugToCategory(null)).toBeUndefined()
    expect(slugToCategory(undefined)).toBeUndefined()
  })
})

describe('suggestCategories — подсказки для пустой выдачи', () => {
  it('did-you-mean: префикс лейбла ставит совпавшую категорию первой', () => {
    // «маник» → Маникюр (по подстроке лейбла категории).
    expect(suggestCategories('маник')[0]).toBe('MANICURE')
  })

  it('did-you-mean: лейбл внутри фразы тоже матчится (q.includes(label))', () => {
    expect(suggestCategories('хочу окрашивание срочно')[0]).toBe('COLORING')
  })

  it('did-you-mean: тянет категорию через название популярной услуги', () => {
    // «шугаринг» — услуга категории Депиляция (нет прямого лейбла-совпадения).
    expect(suggestCategories('шугаринг')).toContain('HAIR_REMOVAL')
  })

  it('ё-нечувствительность: «брови» ищутся одинаково', () => {
    expect(suggestCategories('брови')[0]).toBe('BROWS')
  })

  it('нет совпадения → добор популярными категориями (посетитель не в тупике)', () => {
    const out = suggestCategories('цуйфячыв')
    expect(out).toHaveLength(6)
    expect(out).toContain('MANICURE') // первая популярная
  })

  it('всегда возвращает ровно `limit` (по умолчанию 6), без дублей', () => {
    for (const q of ['маник', 'цуйфячыв', '', 'а']) {
      const out = suggestCategories(q)
      expect(out).toHaveLength(6)
      expect(new Set(out).size).toBe(out.length)
      for (const c of out) expect(VALID_CATEGORIES.has(c)).toBe(true)
    }
  })

  it('пустой / null / undefined запрос не падает — популярная выдача', () => {
    expect(suggestCategories(null)).toHaveLength(6)
    expect(suggestCategories(undefined)).toHaveLength(6)
    expect(suggestCategories('')).toHaveLength(6)
  })

  it('exclude убирает активную категорию из подсказок', () => {
    const out = suggestCategories('маник', { exclude: 'MANICURE' })
    expect(out).not.toContain('MANICURE')
    expect(out).toHaveLength(6)
  })

  it('уважает кастомный limit', () => {
    expect(suggestCategories('', { limit: 3 })).toHaveLength(3)
    expect(suggestCategories('маник', { limit: 4 })).toHaveLength(4)
  })
})
