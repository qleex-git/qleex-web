'use client'

import { MapPin, Search } from 'lucide-react'
import { CategoryIcon, getCategoryLabel, suggestCategories } from '@/lib/categories'
import type { ServiceCategory } from '@/types/api'

/* ── Styles ───────────────────────────────────────────────────────── */

// Self-contained chip (mirrors CatalogResultsToolbar's chipClass tokens, a
// touch larger for the empty-state's breathing room). Theme tokens only —
// dark-safe, no bg-foreground / text-white pairing.
const SUGGESTION_CHIP_CLASS =
  'inline-flex shrink-0 items-center gap-1.5 rounded-full border border-border-interactive bg-card px-3.5 py-2 text-[13px] font-medium text-text-secondary transition-all duration-200 hover:border-border-focus hover:bg-surface-tinted hover:text-foreground active:scale-[0.97]'

// Funnel button styles (primary = filled violet; outline = subtle). Extracted so the
// «Сообщить» CTA can flip between primary (no_supply) and secondary (no_results).
const PRIMARY_BTN =
  'rounded-full bg-primary px-7 py-3 text-[14px] font-bold text-white transition-all duration-300 hover:bg-primary/90 hover:shadow-[var(--shadow-glow-violet)] active:scale-[0.97]'
const OUTLINE_BTN =
  'rounded-full border border-border-interactive px-7 py-3 text-[14px] font-medium text-text-secondary transition-all duration-300 hover:border-border-focus hover:bg-surface-tinted hover:text-text-deep active:scale-[0.97]'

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

  const title = reason === 'no_supply'
    ? cityName ? `Мастера в ${cityName} скоро появятся` : 'Мастера скоро появятся'
    : 'Ничего не найдено'

  const subtitle = reason === 'no_supply'
    ? 'Мы подбираем для вас лучших специалистов — совсем скоро они будут здесь'
    : query
      ? `По запросу «${query}» ничего не найдено. Попробуйте изменить фильтры или запрос`
      : 'Попробуйте изменить фильтры или поисковый запрос'

  return (
    <div className="relative mx-auto flex max-w-md flex-col items-center px-5 py-24 text-center sm:py-32">
      {/* ── Atmospheric orbs — warm gallery spotlights ── */}
      <div
        className="pointer-events-none absolute left-1/2 top-1/2 h-[200px] w-[200px] -translate-x-[65%] -translate-y-[55%] rounded-full opacity-[0.08] blur-[60px]"
        style={{ background: 'var(--raw-violet)' }}
      />
      <div
        className="pointer-events-none absolute left-1/2 top-1/2 h-[160px] w-[160px] -translate-x-[30%] -translate-y-[45%] rounded-full opacity-[0.06] blur-[50px]"
        style={{ background: 'var(--raw-gold)' }}
      />

      {/* ── Floating icon — suspended in anticipation ── */}
      <div className="relative">
        {/* Outer ring glow */}
        <div
          className="absolute -inset-3 rounded-full opacity-[0.12] blur-xl"
          style={{ background: 'var(--gradient-brand)' }}
        />

        {/* Icon circle */}
        <div
          className="relative flex h-20 w-20 items-center justify-center rounded-full bg-surface-tinted"
          style={{
            animation: 'float 4s ease-in-out infinite',
            boxShadow: '0 4px 24px rgba(var(--raw-violet-rgb), 0.08)',
          }}
        >
          <Icon size={30} className="text-primary" strokeWidth={1.5} />
        </div>
      </div>

      {/* ── Copy — warm, not apologetic ── */}
      <h3 className="mt-8 font-display text-[22px] font-semibold leading-tight text-foreground">
        {title}
      </h3>
      <p className="mt-3 max-w-xs text-[15px] leading-relaxed text-text-secondary">
        {subtitle}
      </p>

      {/* ── Search recovery — tappable category suggestions (no_results) ── */}
      {suggestions.length > 0 && (
        <div data-testid="empty-suggestions" className="mt-8 w-full">
          <p className="text-[13px] font-medium text-text-muted">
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

      {/* ── Action funnel ──────────────────────────────────────────────────────
          The demand-capture «Сообщить» CTA is offered in BOTH states: a zero-supply
          expansion city reached via a category/search link still has
          hasActiveFilters=true, so gating notify on !hasActiveFilters hid the whole
          funnel from exactly the users it targets (audit #4). In `no_results` reset
          stays the primary action and notify is a secondary demand signal; in
          `no_supply` notify is primary. */}
      {(onReset || onNotify || onBrowseAllCities) && (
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
      )}

    </div>
  )
}
