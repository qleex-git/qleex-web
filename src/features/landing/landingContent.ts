import { CATEGORY_OPTIONS, categoryToSlug } from '@/lib/categories'
import { FALLBACK_CITIES, cityPrepositional, type CityNamed } from '@/stores/city'
import type { ServiceCategory } from '@/types/api'
import type { LandingScope, LandingSummary } from '@/lib/api/landing-summary'
import type { RelatedGroup } from './SeoCatalogLanding'
import { SOCIAL_PROOF_MIN_BOOKINGS } from '@/features/home/sections/SocialProofSection'

/**
 * Тексты и перелинковка SEO-посадочных каталога — ОДИН источник на все три
 * семейства маршрутов (`/categories/<slug>`, `/cities/<citySlug>`,
 * `/<citySlug>/<categorySlug>`).
 *
 * Раньше каждый `page.tsx` собирал свои `related`-группы и FAQ инлайном:
 * три почти одинаковых куска, которые разъезжались по формулировкам
 * («звонить не нужно» / «без звонков и ожидания» / «Нет. Запись подтверждается
 * онлайн») — при том что обещание продукта одно и то же. Здесь оно одно.
 *
 * Обогащение (число мастеров, «от X ₽», под-услуги, цифры в FAQ) приземлилось
 * СЮДА ЖЕ и питается одним публичным агрегатом
 * (`GET /public/landings/summary`, см. `@/lib/api/landing-summary`). Правило
 * на все функции ниже одно: **ничего не выдумывать**. Агрегат недоступен
 * (`null`), предложения нет (`hasSupply: false`) или конкретное поле `null` —
 * соответствующего текста НЕ СУЩЕСТВУЕТ, а не «0 ₽» / «рейтинг 0». FAQ в этом
 * случае обязан быть побайтово равен прежнему шаблонному — это и есть
 * деградация вместо поломки.
 *
 * Второе правило, столь же жёсткое: **каждая цифра здесь — утверждение про
 * ОБЛАСТЬ посадочной** (город × услуга), а не про отрисованный список.
 * Агрегат считает честный COUNT по городу/категории, тогда как список и
 * режется сервером, и дальше сжимается клиентскими фильтрами: «12» в шапке
 * при восьми карточках под ней — не рассинхрон, а два РАЗНЫХ утверждения.
 * Так же устроены Booking и Yelp: SEO-шапка говорит про область, тулбар
 * выдачи (`CatalogResultsToolbar` — живой `count`) говорит про выдачу.
 * Поэтому формулировки «показано N» / «найдено N» здесь запрещены: после
 * первого же применённого фильтра они станут ложью, тогда как «Ногти — Москва:
 * 12 мастеров» остаётся истиной при любом наборе фильтров.
 */

/* ── Перелинковка ─────────────────────────────────────────────── */

/** Все услуги в этом городе (город × категория). */
export function servicesInCityLinks(city: CityNamed & { slug: string }): RelatedGroup {
  return {
    // Заголовок — фраза с предлогом, поэтому предложный падеж; подписи ссылок
    // ниже — форма «Услуга — Город», она от падежа не зависит.
    heading: `Услуги в ${cityPrepositional(city)}`,
    links: CATEGORY_OPTIONS.map((c) => ({
      name: `${c.label} — ${city.name}`,
      href: `/${city.slug}/${categoryToSlug(c.value)}`,
    })),
  }
}

/** Другие услуги в этом городе — без текущей. */
export function otherServicesInCityLinks(
  city: CityNamed & { slug: string },
  exclude: ServiceCategory,
): RelatedGroup {
  return {
    heading: `Другие услуги в ${cityPrepositional(city)}`,
    links: CATEGORY_OPTIONS.filter((c) => c.value !== exclude).map((c) => ({
      name: `${c.label} — ${city.name}`,
      href: `/${city.slug}/${categoryToSlug(c.value)}`,
    })),
  }
}

/** Соседние категории (общероссийские хабы услуг) — без текущей. */
export function otherCategoryLinks(exclude: ServiceCategory): RelatedGroup {
  return {
    heading: 'Другие услуги',
    links: CATEGORY_OPTIONS.filter((c) => c.value !== exclude).map((c) => ({
      name: c.label,
      href: `/categories/${categoryToSlug(c.value)}`,
    })),
  }
}

/** Эта же категория в популярных городах. */
export function categoryByCityLinks(category: ServiceCategory, label: string): RelatedGroup {
  return {
    heading: `${label} по городам`,
    links: FALLBACK_CITIES.filter((c) => c.isPopular).map((c) => ({
      name: `${label} — ${c.name}`,
      href: `/${c.slug}/${categoryToSlug(category)}`,
    })),
  }
}

/** Эта же категория в ДРУГИХ популярных городах (для город × услуга). */
export function categoryInOtherCitiesLinks(
  category: ServiceCategory,
  label: string,
  excludeCityId: string,
): RelatedGroup {
  return {
    heading: `${label} в других городах`,
    links: FALLBACK_CITIES.filter((c) => c.isPopular && c.id !== excludeCityId).map((c) => ({
      name: `${label} — ${c.name}`,
      href: `/${c.slug}/${categoryToSlug(category)}`,
    })),
  }
}

/** Городские хабы, кроме текущего. */
export function otherCityLinks(excludeCityId: string): RelatedGroup {
  return {
    heading: 'Другие города',
    links: FALLBACK_CITIES.filter((c) => c.isPopular && c.id !== excludeCityId).map((c) => ({
      name: c.name,
      href: `/cities/${c.slug}`,
    })),
  }
}

/* ── Обогащение: форматирование ───────────────────────────────── */

/**
 * `1500` → `1 500 ₽`, где ОБА пробела — неразрывные (` `): сумма не должна
 * рваться переносом строки ни внутри разрядов, ни перед знаком валюты.
 *
 * Руками, а не `Intl.NumberFormat`: разделитель разрядов у RU-локали зависит от
 * версии ICU в рантайме (узкий неразрывный vs обычный неразрывный), а эта
 * строка попадает в серверный HTML и в JSON-LD — она обязана быть одинаковой
 * на любой ноде.
 */
export function formatRubles(value: number): string {
  const NB = ' '
  const sign = value < 0 ? '-' : ''
  const digits = Math.abs(Math.round(value)).toString()
  let out = ''
  for (let i = 0; i < digits.length; i++) {
    if (i > 0 && (digits.length - i) % 3 === 0) out += NB
    out += digits[i]
  }
  return `${sign}${out}${NB}₽`
}

/** Русское склонение по числу: [1, 2–4, 5+]. */
function plural(n: number, forms: [string, string, string]): string {
  const abs = Math.abs(n) % 100
  const tail = abs % 10
  if (abs > 10 && abs < 20) return forms[2]
  if (tail > 1 && tail < 5) return forms[1]
  if (tail === 1) return forms[0]
  return forms[2]
}

export function formatMasterCount(n: number): string {
  return `${n} ${plural(n, ['мастер', 'мастера', 'мастеров'])}`
}

export function formatReviewCount(n: number): string {
  return `${n} ${plural(n, ['отзыв', 'отзыва', 'отзывов'])}`
}

/**
 * Плашка «сколько раз сюда реально записались».
 *
 * Единственный факт посадочной про АКТИВНОСТЬ, а не про наличие предложения,
 * и потому единственный с ОКНОМ в тексте: агрегат считает завершённые визиты
 * за 90 дней, и без «за 3 месяца» цифра читалась бы как «за всё время» — то
 * есть как утверждение, которого бэкенд не делал.
 *
 * Два случая молчания, намеренно неразличимые для читателя:
 * `null` — бэкенд не раскрыл (в выборке меньше трёх мастеров, счётчик стал бы
 * объёмом работы одного узнаваемого человека), и цифра ниже порога. Порог тот
 * же, что на главной ([SOCIAL_PROOF_MIN_BOOKINGS]) и по той же причине: тонкая
 * цифра рядом с «12 мастеров» говорит, что мастерам нечем заняться, — это хуже
 * отсутствия счётчика. Общая константа, а не своя копия, чтобы две поверхности
 * не разъехались в том, какое число считается убедительным.
 */
function visitsFact(s: LandingSummary): string | null {
  const n = s.completedBookingCount
  if (n == null || n < SOCIAL_PROOF_MIN_BOOKINGS) return null
  return `${n} ${plural(n, ['запись', 'записи', 'записей'])} за 3 месяца`
}

/**
 * Единственный гейт на «можно ли вообще что-то утверждать».
 *
 * `hasSupply` и `masterCount > 0` проверяются ОБА: расхождение между ними
 * означало бы рассинхрон бэкенда, и в этом случае мы молчим, а не выбираем,
 * какому из двух полей поверить.
 */
function enriched(s: LandingSummary | null | undefined): LandingSummary | null {
  if (!s || !s.hasSupply || s.masterCount <= 0) return null
  return s
}

/**
 * ЕДИНСТВЕННАЯ точка, где решается «можно ли обогащать эту посадочную».
 *
 * Помимо самого агрегата смотрит на СПИСОК, который страница реально покажет:
 * агрегат и каталог — два разных запроса (бэкенд держит их предикаты
 * видимости в лок-степе, см. `LandingAggregateRepository`), но список ещё и
 * может не прийти вовсе (бэкенд лёг) или прийти пустым. Цифра «12 мастеров»
 * над пустотой — это противоречие на странице, а не обогащение. Поэтому FAQ
 * (собирается в `page.tsx`) и блоки (собираются в компоненте) обязаны брать
 * решение отсюда, а не каждый своё.
 */
export function usableSummary(
  s: LandingSummary | null | undefined,
  masters: readonly unknown[] | null | undefined,
): LandingSummary | null {
  if (!masters || masters.length === 0) return null
  return enriched(s)
}

/** Рейтинг показываем только когда он ПОДКРЕПЛЁН отзывами (иначе — молчим). */
function ratingFact(s: LandingSummary): string | null {
  if (s.avgRating == null || s.reviewCount <= 0) return null
  return `рейтинг ${s.avgRating} — ${formatReviewCount(s.reviewCount)}`
}

/** Человеческие подписи области — те же, что уходят в JSON-LD. */
export interface LandingLabels {
  cityName?: string
  categoryLabel?: string
}

/**
 * Плашка с числом мастеров, НАЗВАННАЯ областью.
 *
 * Голое «12 мастеров» читалось как подпись к списку под ним и переставало быть
 * правдой, стоило посетителю включить фильтр. Названная область
 * («Ногти — Москва: 12 мастеров») остаётся истинной всегда: это утверждение
 * про каталог города, а не про текущую выдачу.
 *
 * Форма «X — Y», а НЕ «X в Y», сознательно — и это решение ПЕРЕСМОТРЕНО
 * после появления предложного падежа (`cityPrepositional`, бэкендовый
 * `CityDto.namePrepositional`): исходная причина («в Москва» — не тот текст)
 * отпала, тире остаётся по второй, независимой причине. Плашка — не фраза, а
 * ЯРЛЫК области, и её форма совпадает с подписями перелинковки («Ногти —
 * Москва») и с остальными тремя ветками ниже («Ногти — вся Россия: …»,
 * «На Qleex: …»), где предлога нет и быть не может. Перевести на «в Москве»
 * только городские ветки — рассинхронизировать один ряд плашек с самим собой.
 * Заголовки-фразы («Услуги в Москве») предложный падеж используют — там это
 * предложение, а не ярлык.
 *
 * Категорийная посадочная общероссийская (`/categories/<slug>` не сужается
 * городом), поэтому её область — «вся Россия», а не умолчание.
 */
function scopeCountFact(masterCount: number, labels?: LandingLabels): string {
  const count = formatMasterCount(masterCount)
  const city = labels?.cityName
  const category = labels?.categoryLabel
  if (category && city) return `${category} — ${city}: ${count}`
  if (city) return `${city}: ${count}`
  if (category) return `${category} — вся Россия: ${count}`
  return `На Qleex: ${count}`
}

/**
 * Короткие плашки под H1. Пустой массив — валидный и частый результат
 * (эндпоинт лёг / город без предложения): вызывающий просто ничего не рендерит.
 *
 * Каждая плашка — утверждение про ОБЛАСТЬ: «сколько мастеров», «от какой цены
 * начинаются цены», «какой средний рейтинг», «сколько визитов за окно». Ни
 * одна не описывает видимый список (см. заголовок модуля).
 */
export function landingFacts(
  s: LandingSummary | null | undefined,
  labels?: LandingLabels,
): string[] {
  const d = enriched(s)
  if (!d) return []
  const facts = [scopeCountFact(d.masterCount, labels)]
  // «цены от X», а не голое «от X»: слово «цены» делает плашку утверждением
  // о прайсе области, а не подписью к первой карточке в списке.
  if (d.priceFromRubles != null) facts.push(`цены от ${formatRubles(d.priceFromRubles)}`)
  const rating = ratingFact(d)
  // «средний» — тот же смысл, что и в FAQ (`supplyAnswer`): агрегат по
  // области, а не рейтинг того, что сейчас видно.
  if (rating) facts.push(`средний ${rating}`)
  const visits = visitsFact(d)
  // Последней: остальные плашки описывают ПРЕДЛОЖЕНИЕ (сколько есть, почём,
  // как оценивают), эта — АКТИВНОСТЬ. Разный род утверждения, поэтому не
  // вклинивается в середину ряда.
  if (visits) facts.push(visits)
  return facts
}

export interface SubServiceLink {
  name: string
  href: string
  /** Рубли или `null` — «цена по запросу». Цену рисуем только когда она есть. */
  priceFromRubles: number | null
}

/**
 * Под-услуги категории → ссылки, СУЖАЮЩИЕ каталог.
 *
 * Ведут в `/masters?q=…` (свободный поиск бэкенда), а не в саму посадочную:
 * посадочная не читает `searchParams`, её SSR-фетч всё равно вернул бы
 * неотфильтрованный список, и ключ react-query разъехался бы с серверным
 * (`resolveSsrSeed`). `/masters` этот параметр умеет и уже помечает такие виды
 * `robots: noindex` — тонкие фильтрованные URL в индекс не попадут.
 *
 * Число мастеров на услугу сознательно НЕ выносится в подпись ссылки: агрегат
 * считает точным предикатом (`ms.name` + видимость), а `?q=` — нечёткий поиск
 * по имени/описанию/услугам, и две цифры рядом с одной ссылкой разошлись бы.
 * Цена «от» — точная и относится к самой услуге, её показываем.
 */
export function subServiceLinks(
  s: LandingSummary | null | undefined,
  scope: LandingScope,
): SubServiceLink[] {
  const d = enriched(s)
  if (!d) return []
  return d.topServices.map((svc) => {
    const params = new URLSearchParams()
    params.set('q', svc.name)
    if (scope.citySlug) params.set('city', scope.citySlug)
    if (scope.category) params.set('category', scope.category)
    return {
      name: svc.name,
      href: `/masters?${params.toString()}`,
      priceFromRubles: svc.priceFromRubles,
    }
  })
}

/* ── FAQ ──────────────────────────────────────────────────────── */

export interface FaqItem {
  q: string
  a: string
}

/**
 * Общий ответ «как это работает» — ровно одна формулировка на все посадочные
 * (раньше их было три слегка разных).
 */
const HOW_TO_BOOK =
  'Выберите мастера, услугу и свободное время в его расписании — запись подтверждается онлайн, звонить не нужно.'

const PRICE_HINT =
  'Цены указаны в карточке каждого мастера и различаются по специалистам. Итоговую сумму вы видите до подтверждения записи.'

/**
 * Ответ про цены на реальных числах. `null` → вызывающий берёт [PRICE_HINT].
 * Медиана добавляется ТОЛЬКО когда она известна и есть с чем сравнивать.
 */
function priceAnswer(s: LandingSummary, subject: string): string | null {
  if (s.priceFromRubles == null) return null
  const median =
    s.priceMedianRubles != null
      ? `, медианная цена — ${formatRubles(s.priceMedianRubles)}`
      : ''
  return `Цены на ${subject} начинаются от ${formatRubles(s.priceFromRubles)}${median}. У каждого мастера своя цена, итоговую сумму вы видите до подтверждения записи.`
}

/**
 * Ответ про объём предложения. Рейтинг подмешивается, только если он есть.
 *
 * «Всего», а не «сейчас»: ответ описывает ОБЛАСТЬ (весь каталог города /
 * категории), и он обязан оставаться верным независимо от того, что посетитель
 * отфильтровал в списке ниже. «Сейчас» читалось как момент времени и намекало
 * на текущую выдачу.
 */
function supplyAnswer(s: LandingSummary, subject: string): string {
  const rating = ratingFact(s)
  const ratingPart = rating ? ` Средний ${rating}.` : ''
  return `Всего на Qleex ${formatMasterCount(s.masterCount)} — ${subject}, с онлайн-записью и актуальным расписанием.${ratingPart}`
}

export function categoryFaq(label: string, s?: LandingSummary | null): FaqItem[] {
  const lower = label.toLowerCase()
  const d = enriched(s)
  return [
    { q: `Как записаться к мастеру по услуге «${lower}»?`, a: HOW_TO_BOOK },
    { q: `Сколько стоит «${lower}»?`, a: (d && priceAnswer(d, `«${lower}»`)) || PRICE_HINT },
    ...(d
      ? [{ q: `Сколько мастеров оказывают услугу «${lower}»?`, a: supplyAnswer(d, `они принимают по услуге «${lower}»`) }]
      : []),
  ]
}

/**
 * @param cityIn город в ПРЕДЛОЖНОМ падеже («Москве»), не в именительном —
 * каждая строка ниже стоит после «в». Берётся из `cityPrepositional(city)`
 * (`@/stores/city`), источник — бэкендовый `CityDto.namePrepositional`.
 */
export function cityFaq(cityIn: string, s?: LandingSummary | null): FaqItem[] {
  const d = enriched(s)
  return [
    {
      q: `Как найти мастера красоты в ${cityIn}?`,
      // «мастера в Москве», а не «мастера Москвы»: родительного падежа в
      // проекте нет, и предлог обходит его без второй таблицы склонений.
      a: `Выберите услугу и удобное время — на Qleex собраны мастера в ${cityIn} с онлайн-записью, реальными отзывами и актуальным расписанием.`,
    },
    { q: 'Нужно ли звонить, чтобы записаться?', a: HOW_TO_BOOK },
    ...(d
      ? [{ q: `Сколько мастеров в ${cityIn} на Qleex?`, a: supplyAnswer(d, `они принимают в ${cityIn}`) }]
      : []),
  ]
}

/** @param cityIn город в ПРЕДЛОЖНОМ падеже — см. [cityFaq]. */
export function cityCategoryFaq(
  label: string,
  cityIn: string,
  s?: LandingSummary | null,
): FaqItem[] {
  const lower = label.toLowerCase()
  const d = enriched(s)
  return [
    {
      q: `Сколько стоит «${lower}» в ${cityIn}?`,
      a: (d && priceAnswer(d, `«${lower}» в ${cityIn}`)) || PRICE_HINT,
    },
    { q: `Как записаться на «${lower}» в ${cityIn}?`, a: HOW_TO_BOOK },
    ...(d
      ? [
          {
            q: `Сколько мастеров делают «${lower}» в ${cityIn}?`,
            a: supplyAnswer(d, `они делают «${lower}» в ${cityIn}`),
          },
        ]
      : []),
  ]
}
