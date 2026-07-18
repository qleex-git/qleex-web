import {
  Scissors, Paintbrush, Sparkles, Footprints, Eye, Sparkle, Palette, Hand,
  Droplets, Zap, PenTool, MoreHorizontal,
} from 'lucide-react'
import type { ServiceCategory } from '@/types/api'

/**
 * ЕДИНСТВЕННЫЙ источник правды по категориям услуг на фронтенде.
 *
 * Значения enum принадлежат бэкенду (`ServiceCategory.kt`, приходят через
 * OpenAPI-пайплайн в `types/api.ts`); этот модуль владеет презентацией:
 * русский лейбл, иконка, порядок, маппинг популярных услуг и единый формат
 * ссылок на каталог (`categoryHref`).
 *
 * Не объявляйте списки категорий нигде больше — `satisfies Record<...>`
 * ниже ломает сборку, если бэкенд добавил/переименовал значение, а этот
 * файл не обновили. Это желаемый режим отказа.
 */

type CategoryIconComponent = React.ComponentType<{ size?: number; className?: string }>

interface CategoryMeta {
  label: string
  icon: CategoryIconComponent
  sortOrder: number
}

const CATEGORY_META = {
  HAIRCUTS: { label: 'Стрижки', icon: Scissors, sortOrder: 1 },
  COLORING: { label: 'Окрашивание', icon: Paintbrush, sortOrder: 2 },
  MANICURE: { label: 'Маникюр', icon: Sparkles, sortOrder: 3 },
  PEDICURE: { label: 'Педикюр', icon: Footprints, sortOrder: 4 },
  BROWS: { label: 'Брови', icon: Eye, sortOrder: 5 },
  LASHES: { label: 'Ресницы', icon: Sparkle, sortOrder: 6 },
  MAKEUP: { label: 'Макияж', icon: Palette, sortOrder: 7 },
  MASSAGE: { label: 'Массаж', icon: Hand, sortOrder: 8 },
  COSMETOLOGY: { label: 'Косметология', icon: Droplets, sortOrder: 9 },
  HAIR_REMOVAL: { label: 'Депиляция', icon: Zap, sortOrder: 10 },
  TATTOO: { label: 'Тату и перманент', icon: PenTool, sortOrder: 11 },
  OTHER: { label: 'Другое', icon: MoreHorizontal, sortOrder: 99 },
} satisfies Record<ServiceCategory, CategoryMeta>

/** Все значения в каноническом порядке (sortOrder). Питает zod-схемы, Set и итерации. */
export const SERVICE_CATEGORY_VALUES = [
  'HAIRCUTS', 'COLORING', 'MANICURE', 'PEDICURE', 'BROWS', 'LASHES',
  'MAKEUP', 'MASSAGE', 'COSMETOLOGY', 'HAIR_REMOVAL', 'TATTOO', 'OTHER',
] as const satisfies readonly ServiceCategory[]

/** Канонический список {value, label} — формат, который ждут селекты и фильтры. */
export const CATEGORY_OPTIONS: { value: ServiceCategory; label: string }[] =
  SERVICE_CATEGORY_VALUES.map((v) => ({ value: v, label: CATEGORY_META[v].label }))

export const VALID_CATEGORIES: ReadonlySet<ServiceCategory> = new Set(SERVICE_CATEGORY_VALUES)

export function getCategoryLabel(value: ServiceCategory): string {
  return CATEGORY_META[value]?.label ?? value
}

export function isServiceCategory(x: string | null | undefined): x is ServiceCategory {
  return x != null && (VALID_CATEGORIES as Set<string>).has(x)
}

/**
 * Значения таксономии v1 → v2: старые диплинки (/masters?category=HAIR из
 * закладок, шар, поисковой выдачи) продолжают работать, а не 400-ят бэкенд.
 */
export const LEGACY_CATEGORY_ALIASES: Record<string, ServiceCategory> = {
  HAIR: 'HAIRCUTS',
  NAILS: 'MANICURE',
  BROWS_LASHES: 'BROWS',
  SKINCARE: 'COSMETOLOGY',
}

/** Единый парсер ?category= из URL: валидное значение, легаси-алиас или undefined. */
export function parseCategoryParam(raw: string | null | undefined): ServiceCategory | undefined {
  if (!raw) return undefined
  if (isServiceCategory(raw)) return raw
  return LEGACY_CATEGORY_ALIASES[raw]
}

/**
 * URL-slug категории — lowercase значения enum с дефисом вместо подчёркивания
 * (`MANICURE` → `manicure`, `HAIR_REMOVAL` → `hair-removal`). Дефис, а не `_`,
 * потому что поисковики делят на токены по дефису, но не по подчёркиванию.
 * Канонический, обратимый, единый для `/categories/<slug>` и `/<city>/<slug>`.
 * Меняешь формат — меняешь и `slugToCategory`.
 */
export function categoryToSlug(category: ServiceCategory): string {
  return category.toLowerCase().replaceAll('_', '-')
}

/**
 * Обратный разбор slug из URL: валидное значение, легаси-алиас v1 (`hair`,
 * `nails`, …) или undefined. Дефисы возвращаем в подчёркивания перед сверкой с
 * enum (`hair-removal` → `HAIR_REMOVAL`). Переиспользует `parseCategoryParam`,
 * поэтому старые диплинки и регистр/разделитель не 404-ят посадочную страницу.
 */
export function slugToCategory(slug: string | null | undefined): ServiceCategory | undefined {
  if (!slug) return undefined
  return parseCategoryParam(slug.toUpperCase().replaceAll('-', '_'))
}

/** Иконки категорий (Lucide) — карточки услуг, фильтры каталога, подсказки поиска. */
export const CATEGORY_ICON_MAP: Record<ServiceCategory, CategoryIconComponent> =
  Object.fromEntries(
    SERVICE_CATEGORY_VALUES.map((v) => [v, CATEGORY_META[v].icon]),
  ) as unknown as Record<ServiceCategory, CategoryIconComponent>

export function CategoryIcon({ category, className, size = 18 }: { category: ServiceCategory; className?: string; size?: number }) {
  // Fallback вместо TypeError: во время деплой-окна (новый FE + старый BE)
  // прилетают значения v1 — страница не должна падать целиком.
  const Icon = CATEGORY_META[category]?.icon ?? MoreHorizontal
  return <Icon size={size} className={className} />
}

/**
 * ЕДИНЫЙ формат ссылок на каталог по категории: `/masters?category=<ENUM>`.
 * `q` добавляется ТОЛЬКО чипами «Популярные услуги» — вместе с явным
 * `tiered=true`, включающим на бэкенде ярусную выдачу (сначала точные
 * совпадения по названию услуги в городе, ниже остальные мастера категории,
 * затем другие города). Без флага q+category остаются строгим AND, поэтому
 * поиск внутри категории из каталога семантику не меняет. Свободный текст из
 * строки поиска ходит отдельным `/masters?q=` без категории.
 */
export function categoryHref(category: ServiceCategory, opts?: { citySlug?: string; q?: string }): string {
  const params = new URLSearchParams({ category })
  if (opts?.q) {
    params.set('q', opts.q)
    params.set('tiered', 'true')
  }
  if (opts?.citySlug) params.set('city', opts.citySlug)
  return `/masters?${params.toString()}`
}

/** Популярные услуги (чипы на главной) — каждая прибита к своей категории. */
export const POPULAR_SERVICES: { label: string; category: ServiceCategory }[] = [
  { label: 'Маникюр', category: 'MANICURE' },
  { label: 'Стрижка женская', category: 'HAIRCUTS' },
  { label: 'Окрашивание', category: 'COLORING' },
  { label: 'Наращивание ресниц', category: 'LASHES' },
  { label: 'Оформление бровей', category: 'BROWS' },
  { label: 'Массаж', category: 'MASSAGE' },
  { label: 'Мужская стрижка', category: 'HAIRCUTS' },
  { label: 'Педикюр', category: 'PEDICURE' },
  { label: 'Чистка лица', category: 'COSMETOLOGY' },
  { label: 'Шугаринг', category: 'HAIR_REMOVAL' },
  { label: 'Укладка', category: 'HAIRCUTS' },
  { label: 'Кератиновое выпрямление', category: 'HAIRCUTS' },
  { label: 'Ламинирование ресниц', category: 'LASHES' },
  { label: 'Макияж', category: 'MAKEUP' },
  { label: 'Депиляция воском', category: 'HAIR_REMOVAL' },
  { label: 'Наращивание ногтей', category: 'MANICURE' },
  { label: 'SPA-уход', category: 'MASSAGE' },
  { label: 'Пилинг', category: 'COSMETOLOGY' },
  { label: 'Татуаж бровей', category: 'TATTOO' },
  { label: 'Стрижка бороды', category: 'HAIRCUTS' },
]

/* ── Поисковые подсказки для пустой выдачи каталога ─────────────────── */

/** Нормализация под нечёткое сравнение: lowercase, ё→е, схлопнутые пробелы. */
function normalizeForMatch(s: string): string {
  return s.toLowerCase().replaceAll('ё', 'е').replace(/\s+/g, ' ').trim()
}

export interface SuggestCategoriesOptions {
  /** Сколько подсказок вернуть (по умолчанию 6). */
  limit?: number
  /** Категория, уже активная в фильтре, — из подсказок исключается. */
  exclude?: ServiceCategory
}

/**
 * Подсказки категорий для empty-state каталога (нулевая выдача по запросу).
 *
 * «Did you mean»: нормализованный запрос сверяется по подстроке с лейблами
 * категорий И названиями популярных услуг — совпавшие категории идут первыми
 * (в каноническом порядке, без дублей). Затем список добирается популярными
 * категориями до `limit`, поэтому посетитель ВСЕГДА получает варианты, даже
 * когда запрос ни с чем не совпал (опечатка). Возвращённую категорию UI
 * применяет как фильтр (`handleCategoryChange`), что заодно чистит неудачный
 * свободный текст — поиск восстанавливается в один тап.
 */
export function suggestCategories(
  query: string | null | undefined,
  { limit = 6, exclude }: SuggestCategoriesOptions = {},
): ServiceCategory[] {
  const q = normalizeForMatch(query ?? '')
  const out: ServiceCategory[] = []
  const add = (cat: ServiceCategory) => {
    if (cat !== exclude && !out.includes(cat)) out.push(cat)
  }

  // 1) did-you-mean — совпадения по подстроке (запрос ≥ 2 символов)
  if (q.length >= 2) {
    for (const cat of SERVICE_CATEGORY_VALUES) {
      const label = normalizeForMatch(CATEGORY_META[cat].label)
      if (label.includes(q) || q.includes(label)) add(cat)
    }
    for (const svc of POPULAR_SERVICES) {
      const label = normalizeForMatch(svc.label)
      if (label.includes(q) || q.includes(label)) add(svc.category)
    }
  }

  // 2) добор популярными категориями (порядок POPULAR_SERVICES), затем каноном
  for (const svc of POPULAR_SERVICES) {
    if (out.length >= limit) break
    add(svc.category)
  }
  for (const cat of SERVICE_CATEGORY_VALUES) {
    if (out.length >= limit) break
    add(cat)
  }

  return out.slice(0, limit)
}
