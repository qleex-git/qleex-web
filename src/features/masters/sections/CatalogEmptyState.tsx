'use client'

import { MapPin, Search } from 'lucide-react'
import { CategoryIcon, getCategoryLabel, suggestCategories } from '@/lib/categories'
import { resolveCityPrepositional } from '@/stores/city'
import type { ServiceCategory } from '@/types/api'
import { EmptyState } from '@/components/shared/EmptyState'

/* ── Styles ───────────────────────────────────────────────────────── */

// Self-contained chip (mirrors CatalogResultsToolbar's chipClass tokens, a
// touch larger for the empty-state's breathing room). Theme tokens only —
// dark-safe, no bg-foreground / text-white pairing.
const SUGGESTION_CHIP_CLASS =
  'inline-flex shrink-0 items-center gap-1.5 rounded-full border border-border-interactive bg-card px-3.5 py-2 text-sm font-medium text-text-secondary transition-all duration-200 hover:border-border-focus hover:bg-surface-tinted hover:text-foreground active:scale-[0.97]'

// Funnel button styles (primary = filled violet; outline = subtle). Extracted so the
// «Сообщить» CTA can flip between primary (no_supply) and secondary (no_results).
const PRIMARY_BTN =
  'rounded-full bg-primary px-7 py-3 text-sm font-bold text-white transition-all duration-300 hover:bg-primary/90 hover:shadow-[var(--shadow-glow-violet)] active:scale-[0.97]'
const OUTLINE_BTN =
  'rounded-full border border-border-interactive px-7 py-3 text-sm font-medium text-text-secondary transition-all duration-300 hover:border-border-focus hover:bg-surface-tinted hover:text-text-deep active:scale-[0.97]'

// EmptyState overrides — the catalog's "floating gallery spotlight" treatment
// (glow rings, 4s float animation, 2xl heading) doesn't fit EmptyState's
// default/compact scale, so title/description classes are fully replaced
// rather than merged (see EmptyState's `titleClassName`/`descriptionClassName`
// escape hatches). The icon itself is wrapped in the glow rings via
// `iconClassName` + `decoration` below rather than the plain default chip.
const TITLE_CLASS = 'mt-8 font-display text-2xl font-semibold leading-tight text-foreground'
const DESCRIPTION_CLASS = 'mt-3 max-w-xs text-base leading-relaxed text-text-secondary'

/* ── Types ────────────────────────────────────────────────────────── */

interface CatalogEmptyStateProps {
  readonly reason: 'no_supply' | 'no_results'
  readonly cityName?: string
  /** Active search query (no_results) — surfaced in the subtitle. */
  readonly query?: string
  /** «Сбросить фильтры» — clears the narrow filters (keeps the current city). */
  readonly onReset?: () => void
  /** «Сообщить, когда появятся мастера» — opens the city-supply waitlist (no_supply). */
  readonly onNotify?: () => void
  /** «Все города» — drops the city filter to browse every city. */
  readonly onBrowseAllCities?: () => void
  /**
   * Tapping a category suggestion (no_results only) — applies it as the catalog
   * filter and clears the failed free-text query, recovering the search in one
   * tap. Wired to `useCatalogFilters.handleCategoryChange` by the page.
   */
  readonly onPickSuggestion?: (category: ServiceCategory) => void
  /** Category already active in the filter — excluded from the suggestions. */
  readonly activeCategory?: ServiceCategory
}

/* ── Component ────────────────────────────────────────────────────── */

export function CatalogEmptyState({
  reason,
  cityName,
  query,
  onReset,
  onNotify,
  onBrowseAllCities,
  onPickSuggestion,
  activeCategory,
}: CatalogEmptyStateProps) {
  const Icon = reason === 'no_supply' ? MapPin : Search

  // Suggestions recover a failed search — only for `no_results` (a `no_supply`
  // city has nothing to filter into) and only when the page wired the handler.
  const suggestions = reason === 'no_results' && onPickSuggestion
    ? suggestCategories(query, { exclude: activeCategory })
    : []

  // «в Москве», не «в Москва»: `cityName` приходит в именительном падеже (им
  // фильтруется каталог), а заголовок — фраза с предлогом. Неизвестный город
  // возвращается как есть — прежний текст вместо пустого.
  const cityIn = cityName ? resolveCityPrepositional(cityName) ?? cityName : undefined

  const title = reason === 'no_supply'
    ? cityIn ? `Мастера в ${cityIn} скоро появятся` : 'Мастера скоро появятся'
    : 'Ничего не найдено'

  const subtitle = reason === 'no_supply'
    ? 'Мы подбираем для вас лучших специалистов — совсем скоро они будут здесь'
    : query
      ? `По запросу «${query}» ничего не найдено. Попробуйте изменить фильтры или запрос`
      : 'Попробуйте изменить фильтры или поисковый запрос'

  /* The funnel row is the empty state's ACTION row, not incidental content — it
     is passed as `actions` so the `default`-size contract is satisfied by the
     type, not by a comment. When NO handler is wired the row cannot render, so
     the state honestly has no exit → it is rendered `compact` instead of
     `default` (the union now rejects a possibly-empty `actions`). Visually
     identical: every class the two sizes differ on (py-*, icon/title/description
     scale) is overridden below, and twMerge lets `className` win. */
  const funnel = (onReset || onNotify || onBrowseAllCities) ? (
    <div className="mt-10 flex flex-wrap items-center justify-center gap-3">
      {onReset && (
        <button data-testid="empty-reset" onClick={onReset} className={PRIMARY_BTN}>
          Сбросить фильтры
        </button>
      )}
      {onNotify && (
        <button
          data-testid="empty-notify"
          onClick={onNotify}
          className={reason === 'no_supply' ? PRIMARY_BTN : OUTLINE_BTN}
        >
          Сообщить, когда появятся мастера
        </button>
      )}
      {onBrowseAllCities && (
        <button data-testid="empty-browse-all" onClick={onBrowseAllCities} className={OUTLINE_BTN}>
          Все города
        </button>
      )}
    </div>
  ) : null

  /* Everything except the size/actions pair — shared verbatim by both branches. */
  const shared = {
    className: 'mx-auto max-w-md px-5 py-24 sm:py-32',
    /* Restores the view signal the (now deleted) CityEmptyState used to emit for
       the zero-supply funnel: `empty_state_viewed { page }` from EmptyState. */
    page: reason === 'no_supply' ? 'catalog_no_supply' : 'catalog_no_results',
    icon: (
        <>
          {/* Outer ring glow */}
          <div
            className="absolute -inset-3 rounded-full opacity-[0.12] blur-xl"
            style={{ background: 'var(--gradient-brand)' }}
          />
          <Icon size={30} className="relative text-primary" strokeWidth={1.5} />
        </>
    ),
    iconClassName:
      'relative flex h-20 w-20 items-center justify-center rounded-full bg-surface-tinted animate-[float_4s_ease-in-out_infinite] shadow-[var(--shadow-brand-hover-soft)]',
    title,
    titleClassName: TITLE_CLASS,
    description: subtitle,
    descriptionClassName: DESCRIPTION_CLASS,
    decoration: (
        <>
          {/* ── Atmospheric orbs — warm gallery spotlights ── */}
          <div
            className="pointer-events-none absolute left-1/2 top-1/2 h-[200px] w-[200px] -translate-x-[65%] -translate-y-[55%] rounded-full opacity-[0.08] blur-[60px]"
            style={{ background: 'var(--q-primary)' }}
          />
          <div
            className="pointer-events-none absolute left-1/2 top-1/2 h-[160px] w-[160px] -translate-x-[30%] -translate-y-[45%] rounded-full opacity-[0.06] blur-[50px]"
            style={{ background: 'var(--q-accent)' }}
          />
        </>
    ),
  }

  const body = (
    <>
      {/* ── Search recovery — tappable category suggestions (no_results) ── */}
      {suggestions.length > 0 && (
        <div data-testid="empty-suggestions" className="mt-8 w-full">
          <p className="text-sm font-medium text-text-muted">
            Возможно, вам подойдёт
          </p>
          <div
            role="group"
            aria-label="Подсказки поиска"
            className="mt-3 flex flex-wrap items-center justify-center gap-2"
          >
            {suggestions.map((cat) => (
              <button
                key={cat}
                type="button"
                data-testid={`empty-suggestion-${cat}`}
                onClick={() => onPickSuggestion?.(cat)}
                aria-label={`Искать в категории: ${getCategoryLabel(cat)}`}
                className={SUGGESTION_CHIP_CLASS}
              >
                <CategoryIcon category={cat} size={14} className="text-primary" />
                {getCategoryLabel(cat)}
              </button>
            ))}
          </div>
        </div>
      )}
    </>
  )

  return funnel
    ? <EmptyState {...shared} actions={funnel}>{body}</EmptyState>
    : <EmptyState {...shared} size="compact">{body}</EmptyState>
}
