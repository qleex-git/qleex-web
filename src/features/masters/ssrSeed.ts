import { findCityByToken } from '@/stores/city'
import { normalizeFilters, type MasterFilters, type ListingType } from '@/hooks/useMasters'
import type { MasterSort, MasterProfileSummary, ServiceCategory } from '@/types/api'

/**
 * Запрос, который серверный `page.tsx` РЕАЛЬНО отправил в бэкенд, готовя
 * `initialData`. Только эти четыре параметра сервер и применяет (см.
 * `buildFetchPath` в `masters/page.tsx` и `fetch*Masters` в посадочных).
 */
export interface InitialQuery {
  /** Город как в URL/пути (slug, id или имя) — сервер фетчил по его ИМЕНИ. */
  city?: string
  q?: string
  sort?: MasterSort
  category?: ServiceCategory
  /** Явный opt-in ярусной выдачи (чипы главной) — SSR-фетч должен совпадать с клиентским. */
  tiered?: boolean
}

/**
 * Решает, можно ли отдать серверный список каталога первому клиентскому
 * рендеру — то есть КЛЮЧ react-query, под который сервер бы его положил,
 * совпадает с ключом, который строит `useMastersList` прямо сейчас.
 *
 * Зачем это чистая функция, а не `setQueryData` в `useEffect` (как было):
 * эффекты на сервере не выполняются, поэтому первый HTML содержал скелетоны
 * вместо карточек — SEO-посадочные отдавали краулеру страницу без мастеров.
 * Результат уходит в `useMastersList(..., { initialData })`: react-query кладёт
 * его в кэш ровно под текущий ключ, синхронно и на сервере тоже.
 *
 * Пересчитывается КАЖДЫЙ рендер: как только пользователь меняет фильтры,
 * серверный и клиентский запросы расходятся, функция возвращает `undefined`,
 * и новый ключ данными не засевается (иначе список Москвы «переехал» бы под
 * ключ Казани — ровно тот класс бага, из-за которого старый код перестраховывался
 * и не сеял вообще ничего без `?city=`).
 */
export function resolveSsrSeed({
  initialQuery,
  initialData,
  clientFilters,
  listingType,
}: {
  initialQuery: InitialQuery
  initialData: MasterProfileSummary[] | null
  clientFilters: MasterFilters
  listingType: ListingType
}): MasterProfileSummary[] | undefined {
  if (!initialData) return undefined

  // Режим доступности ходит в ДРУГОЙ эндпоинт (useMastersAvailability) —
  // `normalizeFilters` про `availableDate` ничего не знает, поэтому отсекаем явно.
  if (clientFilters.availableDate) return undefined

  // Сервер всегда фетчит полный список ('all'); салонная/мастерская нарезка —
  // клиентский `select`, но ключ у неё другой.
  if (listingType !== 'all') return undefined

  const serverFilters: MasterFilters = {
    city: initialQuery.city ? findCityByToken(initialQuery.city)?.name ?? initialQuery.city : undefined,
    q: initialQuery.q,
    sort: initialQuery.sort ?? 'DEFAULT',
    category: initialQuery.category,
    tiered: initialQuery.tiered,
  }

  const same =
    JSON.stringify(sorted(normalizeFilters(serverFilters))) ===
    JSON.stringify(sorted(normalizeFilters(clientFilters)))

  return same ? initialData : undefined
}

/** Порядок ключей не должен влиять на сравнение. */
function sorted(o: Record<string, unknown>): [string, unknown][] {
  return Object.entries(o).sort(([a], [b]) => a.localeCompare(b))
}
