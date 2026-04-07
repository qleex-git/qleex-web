'use client'

import { cn } from '@/lib/utils'
import { MapPin, Search } from 'lucide-react'

/* ── Types ────────────────────────────────────────────────────────── */

interface CatalogEmptyStateProps {
  readonly reason: 'no_supply' | 'no_results'
  readonly cityName?: string
  readonly onReset?: () => void
  readonly onBrowseAll?: () => void
}

/* ── Component ────────────────────────────────────────────────────── */

export function CatalogEmptyState({
  reason,
  cityName,
  onReset,
  onBrowseAll,
}: CatalogEmptyStateProps) {
  const Icon = reason === 'no_supply' ? MapPin : Search

  const title = reason === 'no_supply'
    ? cityName ? `Мастера в ${cityName} скоро появятся` : 'Мастера скоро появятся'
    : 'Ничего не найдено'

  const subtitle = reason === 'no_supply'
    ? 'Мы подбираем для вас лучших специалистов — совсем скоро они будут здесь'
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

      {/* ── Action buttons ── */}
      {(onReset || onBrowseAll) && (
        <div className="mt-10 flex flex-wrap items-center justify-center gap-3">
          {onReset && (
            <button
              onClick={onReset}
              className={cn(
                'rounded-full bg-primary px-7 py-3 text-[14px] font-bold text-white',
                'transition-all duration-300',
                'hover:bg-primary/90 hover:shadow-[var(--shadow-glow-violet)]',
                'active:scale-[0.97]',
              )}
            >
              Сбросить фильтры
            </button>
          )}
          {onBrowseAll && (
            <button
              onClick={onBrowseAll}
              className={cn(
                'rounded-full border border-border-interactive px-7 py-3 text-[14px] font-medium text-text-secondary',
                'transition-all duration-300',
                'hover:border-border-focus hover:bg-surface-tinted hover:text-text-deep',
                'active:scale-[0.97]',
              )}
            >
              Все города
            </button>
          )}
        </div>
      )}

      {/* Float animation keyframe */}
      <style dangerouslySetInnerHTML={{ __html: `
        @keyframes float {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(-6px); }
        }
      `}} />
    </div>
  )
}
