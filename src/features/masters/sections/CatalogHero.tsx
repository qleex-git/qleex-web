'use client'

import { useState, useEffect, useRef } from 'react'
import { cn } from '@/lib/utils'
import { Search, LayoutGrid, Map } from 'lucide-react'
import { GradientText } from '@/components/shared/GradientText'
import { CategoryChip } from '@/components/shared/CategoryChip'
import { pluralMasters } from '@/features/masters/constants'
import { CATEGORY_OPTIONS } from '@/lib/categories'
import { resolveCityPrepositional } from '@/stores/city'
import type { ServiceCategory } from '@/types/api'

/* ── Animated counter ─────────────────────────────────────────────── */

function useCountUp(target: number, duration = 1400): number {
  const [count, setCount] = useState(0)
  const prevTarget = useRef(0)

  useEffect(() => {
    if (target <= 0 || target === prevTarget.current) return
    prevTarget.current = target
    const start = performance.now()
    let frame: number

    function tick(now: number) {
      const elapsed = now - start
      const progress = Math.min(elapsed / duration, 1)
      const eased = 1 - Math.pow(1 - progress, 3)
      setCount(Math.round(eased * target))
      if (progress < 1) frame = requestAnimationFrame(tick)
    }

    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [target, duration])

  return count
}

/* ── Types ────────────────────────────────────────────────────────── */

interface CatalogHeroProps {
  readonly cityName: string
  readonly masterCount?: number
  readonly searchQuery: string
  readonly onSearchChange: (q: string) => void
  readonly onSearch: () => void
  readonly viewMode: 'grid' | 'map'
  readonly onViewModeToggle: () => void
  readonly activeCategory?: ServiceCategory
  readonly onCategoryChange: (cat: ServiceCategory | undefined) => void
  /**
   * Скрыть собственный заголовочный блок (eyebrow + H1). Ставится, когда Hero
   * встроен в обвязку с собственным H1 (SEO-посадки `SeoCatalogLanding`) —
   * иначе на странице оказываются два H1 и два визуальных заголовка.
   * Функциональная часть (счётчик, поиск, чипы) остаётся.
   */
  readonly hideHeading?: boolean
}

/* ── Component ────────────────────────────────────────────────────── */

export function CatalogHero({
  cityName,
  masterCount,
  searchQuery,
  onSearchChange,
  onSearch,
  viewMode,
  onViewModeToggle,
  activeCategory,
  onCategoryChange,
  hideHeading = false,
}: CatalogHeroProps) {
  const [searchFocused, setSearchFocused] = useState(false)
  const animatedCount = useCountUp(masterCount ?? 0)
  const hasCount = masterCount != null && masterCount > 0
  // `cityName` — ИМЕНИТЕЛЬНЫЙ падеж (им же фильтруется каталог и адресуется
  // карта). Строка ниже стоит после «в», поэтому здесь нужен предложный:
  // «в Екатеринбурге», не «в Екатеринбург». Неизвестный город возвращается
  // как есть — текст останется прежним, а не пустым.
  const cityIn = resolveCityPrepositional(cityName) ?? cityName

  return (
    <section className="relative pb-9 pt-11 sm:pb-10 sm:pt-14">
      <div className="relative z-10">
        {/* ── Title row + view toggle ── */}
        <div className="mb-7 flex flex-wrap items-end justify-between gap-4 sm:mb-8">
          {/* Left column renders only when it has content — when the heading is
              hidden (embedded SEO landing) AND the count hasn't loaded yet, we
              skip the empty <div> entirely; the toggle stays right via ml-auto. */}
          {(!hideHeading || hasCount) && (
            <div className="max-w-[800px]">
              {!hideHeading && (
                <>
                  <p className="mb-3 text-xs font-bold uppercase tracking-[0.12em] text-text-muted">
                    Каталог мастеров
                  </p>
                  <h1 data-testid="masters-heading" className="font-display text-4xl font-semibold leading-[1.1] tracking-[-0.02em] text-foreground sm:text-5xl">
                    Найдите своего{' '}<GradientText>мастера</GradientText>
                  </h1>
                </>
              )}

              {hasCount && (
                <p className={cn('text-base leading-relaxed text-text-secondary', !hideHeading && 'mt-3.5')}>
                  <span className="font-display text-2xl font-bold tabular-nums text-primary">
                    {animatedCount.toLocaleString('ru-RU')}
                  </span>
                  {' '}{pluralMasters(masterCount)} красоты в {cityIn} ждут вас
                </p>
              )}
            </div>
          )}

          <button
            onClick={onViewModeToggle}
            className="ml-auto flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-border-interactive text-text-secondary transition-all duration-200 hover:border-border-focus hover:bg-surface-tinted hover:text-foreground active:scale-[0.95]"
            aria-label={viewMode === 'grid' ? 'Показать карту' : 'Показать список'}
          >
            {viewMode === 'grid' ? <Map size={18} /> : <LayoutGrid size={18} />}
          </button>
        </div>

        {/* ── Glass search bar ── */}
        <div
          className={cn(
            'flex items-center gap-3 rounded-[22px] border p-1.5 pl-5 backdrop-blur-2xl transition-all duration-[400ms]',
            searchFocused
              ? 'border-primary/25 shadow-[var(--shadow-brand-ring-lifted)]'
              : 'border-white/50 shadow-[0_4px_24px_rgba(0,0,0,0.05)]',
          )}
          style={{ background: 'var(--glass)', maxWidth: 860 }}
        >
          <Search
            size={20}
            className={cn(
              'shrink-0 transition-colors duration-300',
              searchFocused ? 'text-primary' : 'text-text-muted',
            )}
          />
          <input
            type="text"
            inputMode="search"
            enterKeyHint="search"
            autoCapitalize="none"
            autoCorrect="off"
            aria-label="Поиск мастеров"
            placeholder="Стрижка, маникюр, массаж..."
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && onSearch()}
            onFocus={() => setSearchFocused(true)}
            onBlur={() => setSearchFocused(false)}
            className="min-h-[44px] w-full bg-transparent text-base font-medium text-foreground outline-none placeholder:text-text-placeholder"
          />
          <button
            onClick={onSearch}
            className="shrink-0 rounded-2xl bg-primary px-8 py-3.5 text-sm font-bold text-white shadow-[var(--shadow-brand-sm-hover)] transition-all duration-200 hover:scale-[1.02] hover:bg-primary/90 active:scale-[0.98]"
          >
            Найти
          </button>
        </div>

        {/* ── Category chips — static wrap (shared CategoryChip: theme-adaptive) ── */}
        <div className="mt-5 flex flex-wrap gap-2" style={{ maxWidth: 860 }}>
          <CategoryChip active={!activeCategory} onClick={() => onCategoryChange(undefined)}>
            Все
          </CategoryChip>
          {CATEGORY_OPTIONS.map(cat => (
            <CategoryChip
              key={cat.value}
              active={activeCategory === cat.value}
              onClick={() => onCategoryChange(activeCategory === cat.value ? undefined : cat.value)}
            >
              {cat.label}
            </CategoryChip>
          ))}
        </div>
      </div>
    </section>
  )
}
