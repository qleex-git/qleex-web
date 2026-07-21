/**
 * Обогащение посадочных РЕАЛЬНЫМИ агрегатами.
 *
 * Два инварианта.
 *
 * 1. НИЧЕГО НЕ ВЫДУМЫВАТЬ. `null` цена → строки «от X ₽» не существует вовсе;
 *    `avgRating: null` → нет рейтинга; `hasSupply: false` → нет ни одного
 *    факта. Тексты FAQ при отсутствии агрегата обязаны совпадать с
 *    дообогащёнными (шаблонными) — это и есть доказательство того, что падение
 *    эндпоинта деградирует страницу, а не ломает её.
 *
 * 2. ВСЁ, что утверждается цифрой, относится к ОБЛАСТИ посадочной (город ×
 *    услуга), а не к тому, что сейчас в списке. Агрегат — честный COUNT по
 *    городу/категории; отрисованный список режется сервером и дальше сжимается
 *    клиентскими фильтрами, так что «12» в шапке и 8 карточек под ней — не баг,
 *    а разные утверждения. Ровно так устроены Booking и Yelp: SEO-шапка
 *    говорит про область, тулбар выдачи (`CatalogResultsToolbar`, живой
 *    `count`) — про выдачу. Отсюда запрет на формулировки «показано N» /
 *    «найдено N» в этом модуле: они были бы ЛОЖНЫ после первого же фильтра.
 *
 * Суммы с неразрывными пробелами строятся через `formatRubles`, а не
 * копируются литералом: невидимый U+00A0 в исходнике теста — гарантированная
 * ловушка при следующем редактировании.
 */
import { describe, it, expect } from 'vitest'
import {
  formatRubles,
  formatMasterCount,
  formatReviewCount,
  landingFacts,
  subServiceLinks,
  categoryFaq,
  cityFaq,
  cityCategoryFaq,
} from '../landingContent'
import type { LandingSummary } from '@/lib/api/landing-summary'

function summary(over: Partial<LandingSummary> = {}): LandingSummary {
  return {
    city: { id: 'moscow', name: 'Москва', slug: 'moscow' },
    category: { id: 'MANICURE', name: 'Ногти', order: 1 },
    masterCount: 12,
    serviceCount: 48,
    priceFromRubles: 1500,
    priceMedianRubles: 2400,
    avgRating: 4.8,
    reviewCount: 120,
    topServices: [
      { name: 'Маникюр с покрытием', masterCount: 9, priceFromRubles: 1500 },
      { name: 'Наращивание ногтей', masterCount: 4, priceFromRubles: null },
    ],
    completedBookingCount: null,
    hasSupply: true,
    ...over,
  }
}

/** Подписи области — те же, что страницы передают в `SeoCatalogLanding`. */
const MOSCOW_NAILS = { cityName: 'Москва', categoryLabel: 'Ногти' }

/** Формулировки, читающиеся как утверждение про ВИДИМЫЙ список. */
const LIST_WORDING = /показ|найден|результат|в выдаче|на странице/i

describe('форматирование', () => {
  it('рубли — неразрывные разряды и знак валюты', () => {
    expect(formatRubles(1500)).toBe('1 500 ₽')
    expect(formatRubles(900)).toBe('900 ₽')
    expect(formatRubles(1234567)).toBe('1 234 567 ₽')
  })

  it('склонение «мастер»', () => {
    expect(formatMasterCount(1)).toBe('1 мастер')
    expect(formatMasterCount(2)).toBe('2 мастера')
    expect(formatMasterCount(5)).toBe('5 мастеров')
    expect(formatMasterCount(11)).toBe('11 мастеров')
    expect(formatMasterCount(21)).toBe('21 мастер')
    expect(formatMasterCount(112)).toBe('112 мастеров')
  })

  it('склонение «отзыв»', () => {
    expect(formatReviewCount(1)).toBe('1 отзыв')
    expect(formatReviewCount(3)).toBe('3 отзыва')
    expect(formatReviewCount(120)).toBe('120 отзывов')
  })
})

describe('фактические плашки', () => {
  it('полный агрегат — мастера, цена, рейтинг; каждая плашка названа областью', () => {
    expect(landingFacts(summary(), MOSCOW_NAILS)).toEqual([
      'Ногти — Москва: 12 мастеров',
      `цены от ${formatRubles(1500)}`,
      'средний рейтинг 4.8 — 120 отзывов',
    ])
  })

  it('только город — область названа городом', () => {
    expect(landingFacts(summary(), { cityName: 'Москва' })[0]).toBe('Москва: 12 мастеров')
  })

  it('только категория — область названа страной (посадочная общероссийская)', () => {
    expect(landingFacts(summary(), { categoryLabel: 'Ногти' })[0]).toBe('Ногти — вся Россия: 12 мастеров')
  })

  it('без подписей — область всё равно названа, а не оставлена голым числом', () => {
    expect(landingFacts(summary())[0]).toBe('На Qleex: 12 мастеров')
  })

  it('ни одна плашка не читается как «показано / найдено N»', () => {
    const text = landingFacts(summary(), MOSCOW_NAILS).join(' ')
    expect(text).not.toMatch(LIST_WORDING)
  })

  it('цена null → строки «от X ₽» НЕТ вовсе', () => {
    const facts = landingFacts(summary({ priceFromRubles: null }), MOSCOW_NAILS)
    expect(facts).toEqual(['Ногти — Москва: 12 мастеров', 'средний рейтинг 4.8 — 120 отзывов'])
    expect(facts.join(' ')).not.toContain('₽')
  })

  it('рейтинг null → рейтинга НЕТ (и никакого 0)', () => {
    const facts = landingFacts(summary({ avgRating: null, reviewCount: 0 }), MOSCOW_NAILS)
    expect(facts).toEqual(['Ногти — Москва: 12 мастеров', `цены от ${formatRubles(1500)}`])
    expect(facts.join(' ')).not.toContain('рейтинг')
  })

  it('нулевое предложение → фактов нет вообще', () => {
    expect(
      landingFacts(
        summary({ hasSupply: false, masterCount: 0, priceFromRubles: null, avgRating: null, reviewCount: 0, topServices: [] }),
        MOSCOW_NAILS,
      ),
    ).toEqual([])
  })

  it('агрегат недоступен → фактов нет', () => {
    expect(landingFacts(null, MOSCOW_NAILS)).toEqual([])
    expect(landingFacts(undefined, MOSCOW_NAILS)).toEqual([])
  })

  it('hasSupply true, но masterCount 0 (рассинхрон бэкенда) → фактов нет', () => {
    expect(landingFacts(summary({ masterCount: 0 }), MOSCOW_NAILS)).toEqual([])
  })

  // Счётчик визитов — единственная плашка про АКТИВНОСТЬ, а не про наличие
  // предложения, и единственная, у которой есть окно. Окно обязано быть в
  // тексте: «418 записей» без него читается как «за всё время».
  it('завершённые визиты — плашка с явным окном, последней в ряду', () => {
    expect(landingFacts(summary({ completedBookingCount: 418 }), MOSCOW_NAILS)).toEqual([
      'Ногти — Москва: 12 мастеров',
      `цены от ${formatRubles(1500)}`,
      'средний рейтинг 4.8 — 120 отзывов',
      '418 записей за 3 месяца',
    ])
  })

  it.each([
    ['не раскрыто бэкендом (тонкая выборка)', null],
    ['честный ноль', 0],
    ['тонкая цифра ниже порога', 99],
  ])('визиты (%s) → плашки нет, и ничего не выдумано', (_label, count) => {
    const facts = landingFacts(summary({ completedBookingCount: count }), MOSCOW_NAILS)
    expect(facts.join(' ')).not.toContain('запис')
    expect(facts).toHaveLength(3)
  })

  it('порог включающий', () => {
    expect(landingFacts(summary({ completedBookingCount: 100 }), MOSCOW_NAILS).at(-1)).toBe(
      '100 записей за 3 месяца',
    )
  })

  it('склонение визитов', () => {
    expect(landingFacts(summary({ completedBookingCount: 101 }), MOSCOW_NAILS).at(-1)).toBe(
      '101 запись за 3 месяца',
    )
    expect(landingFacts(summary({ completedBookingCount: 102 }), MOSCOW_NAILS).at(-1)).toBe(
      '102 записи за 3 месяца',
    )
    expect(landingFacts(summary({ completedBookingCount: 111 }), MOSCOW_NAILS).at(-1)).toBe(
      '111 записей за 3 месяца',
    )
  })
})

describe('под-услуги', () => {
  it('ведут в отфильтрованный каталог и несут только ТОЧНУЮ цену', () => {
    const links = subServiceLinks(summary(), { citySlug: 'moscow', category: 'MANICURE' })
    expect(links).toEqual([
      {
        name: 'Маникюр с покрытием',
        href: '/masters?q=%D0%9C%D0%B0%D0%BD%D0%B8%D0%BA%D1%8E%D1%80+%D1%81+%D0%BF%D0%BE%D0%BA%D1%80%D1%8B%D1%82%D0%B8%D0%B5%D0%BC&city=moscow&category=MANICURE',
        priceFromRubles: 1500,
      },
      {
        name: 'Наращивание ногтей',
        href: '/masters?q=%D0%9D%D0%B0%D1%80%D0%B0%D1%89%D0%B8%D0%B2%D0%B0%D0%BD%D0%B8%D0%B5+%D0%BD%D0%BE%D0%B3%D1%82%D0%B5%D0%B9&city=moscow&category=MANICURE',
        priceFromRubles: null,
      },
    ])
  })

  it('без города и категории — ссылка только на поиск', () => {
    const [first] = subServiceLinks(summary(), {})
    expect(first?.href.startsWith('/masters?q=')).toBe(true)
    expect(first?.href).not.toContain('city=')
    expect(first?.href).not.toContain('category=')
  })

  it('нет предложения / нет агрегата → ничего', () => {
    expect(subServiceLinks(summary({ hasSupply: false }), {})).toEqual([])
    expect(subServiceLinks(null, {})).toEqual([])
  })
})

describe('FAQ', () => {
  it('без агрегата остаётся ровно прежним шаблонным (деградация)', () => {
    expect(categoryFaq('Ногти')).toEqual(categoryFaq('Ногти', null))
    expect(cityFaq('Москва')).toEqual(cityFaq('Москва', null))
    expect(cityCategoryFaq('Ногти', 'Москва')).toEqual(cityCategoryFaq('Ногти', 'Москва', null))

    const generic = categoryFaq('Ногти')
    expect(generic).toHaveLength(2)
    expect(generic.map((f) => f.a).join(' ')).not.toMatch(/\d/)
  })

  it('город × категория: цены и число мастеров попадают в ответы', () => {
    const faq = cityCategoryFaq('Ногти', 'Москва', summary())
    const text = faq.map((f) => `${f.q} ${f.a}`).join('\n')
    expect(text).toContain(formatRubles(1500))
    expect(text).toContain(formatRubles(2400))
    expect(text).toContain('12 мастеров')
    expect(text).toContain('4.8')
  })

  it('ответы про объём предложения говорят про ОБЛАСТЬ, а не про видимый список', () => {
    const texts = [
      cityCategoryFaq('Ногти', 'Москва', summary()),
      cityFaq('Москва', summary()),
      categoryFaq('Ногти', summary()),
    ].map((faq) => faq.map((f) => `${f.q} ${f.a}`).join('\n'))

    for (const text of texts) expect(text).not.toMatch(LIST_WORDING)
    // …и при этом область названа явно: «всего», а не «сейчас видно».
    expect(texts[0]).toContain('Всего на Qleex')
  })

  it('цена null → в FAQ не появляется ни одной суммы', () => {
    const faq = cityCategoryFaq('Ногти', 'Москва', summary({ priceFromRubles: null, priceMedianRubles: null }))
    expect(faq.map((f) => f.a).join(' ')).not.toContain('₽')
  })

  it('медиана null при известном минимуме — только «от»', () => {
    const faq = cityCategoryFaq('Ногти', 'Москва', summary({ priceMedianRubles: null }))
    const text = faq.map((f) => f.a).join(' ')
    expect(text).toContain(formatRubles(1500))
    expect(text).not.toContain('медиан')
  })

  it('нулевое предложение → шаблонный FAQ без чисел', () => {
    const empty = summary({
      hasSupply: false,
      masterCount: 0,
      priceFromRubles: null,
      priceMedianRubles: null,
      avgRating: null,
      reviewCount: 0,
      topServices: [],
    })
    expect(cityCategoryFaq('Ногти', 'Москва', empty)).toEqual(cityCategoryFaq('Ногти', 'Москва'))
    expect(cityFaq('Москва', empty)).toEqual(cityFaq('Москва'))
    expect(categoryFaq('Ногти', empty)).toEqual(categoryFaq('Ногти'))
  })

  it('город: число мастеров в ответе', () => {
    const text = cityFaq('Москва', summary()).map((f) => f.a).join(' ')
    expect(text).toContain('12 мастеров')
  })

  it('категория: цена в ответе', () => {
    const text = categoryFaq('Ногти', summary({ city: null })).map((f) => f.a).join(' ')
    expect(text).toContain(formatRubles(1500))
  })
})
