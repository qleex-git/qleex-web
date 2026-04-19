'use client'

/* eslint-disable @next/next/no-img-element --
 * User-uploaded avatars/portfolio photos served from backend. Migrate to
 * next/image once the backend image hostname is added to next.config.ts
 * remotePatterns (currently only localhost is whitelisted).
 */

import { useRef, useState, useCallback, useEffect } from 'react'
import { cn } from '@/lib/utils'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import type { MasterProfileSummary } from '@/types/api'

/* ── Carousel animation styles ───────────────────────────────────── */

const CAROUSEL_STYLES = `
  .featured-track {
    scroll-behavior: auto;
  }
  .featured-track[data-animating="true"] .featured-card {
    transition: transform 0.55s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.55s cubic-bezier(0.22, 1, 0.36, 1);
  }
  .featured-card {
    transition: transform 0.3s ease, opacity 0.3s ease;
  }
  .featured-arrow {
    transition: all 0.3s cubic-bezier(0.22, 1, 0.36, 1);
  }
  .featured-arrow:hover {
    transform: translateY(-50%) scale(1.08);
  }
  .featured-arrow:active {
    transform: translateY(-50%) scale(0.95);
  }
`

/* ── Vitrine gradient palette ────────────────────────────────────── */

const VITRINE_GRADIENTS = [
  'linear-gradient(160deg, var(--raw-violet) 0%, #9F7AEA 40%, var(--raw-gold) 100%)',
  'linear-gradient(160deg, var(--raw-dark) 0%, var(--raw-text-deep) 45%, var(--raw-violet) 100%)',
  'linear-gradient(160deg, var(--raw-gold) 0%, var(--raw-gold) 35%, var(--raw-violet) 100%)',
  'linear-gradient(160deg, #4C1D95 0%, var(--raw-violet) 50%, #C084FC 100%)',
]

function initials(name: string): string {
  return name.split(' ').map(w => w[0]).slice(0, 2).join('').toUpperCase()
}

/* ── Types ────────────────────────────────────────────────────────── */

interface FeaturedSectionProps {
  readonly masters: MasterProfileSummary[]
  readonly onTapMaster: (id: string) => void
}

/* ── Component ────────────────────────────────────────────────────── */

export function FeaturedSection({ masters, onTapMaster }: FeaturedSectionProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const trackRef = useRef<HTMLDivElement>(null)
  const isDesktop = useMediaQuery('(min-width: 768px)')
  const [page, setPage] = useState(0)
  const [cardsPerPage, setCardsPerPage] = useState(3)
  const [isAnimating, setIsAnimating] = useState(false)
  const cardWidth = isDesktop ? 380 : 300
  const gap = isDesktop ? 20 : 16

  // Calculate cards per page based on container width
  useEffect(() => {
    const el = containerRef.current
    if (!el) return
    const calc = () => {
      const w = el.clientWidth
      const perPage = Math.max(1, Math.floor((w + gap) / (cardWidth + gap)))
      setCardsPerPage(perPage)
      setPage(prev => Math.min(prev, Math.max(0, Math.ceil(masters.length / perPage) - 1)))
    }
    calc()
    const ro = new ResizeObserver(calc)
    ro.observe(el)
    return () => ro.disconnect()
  }, [masters.length, cardWidth, gap])

  const totalPages = Math.max(1, Math.ceil(masters.length / cardsPerPage))

  const goToPage = useCallback((dir: 'left' | 'right') => {
    if (isAnimating) return
    setIsAnimating(true)
    setPage(prev => {
      if (dir === 'right') return Math.min(totalPages - 1, prev + 1)
      return Math.max(0, prev - 1)
    })
    setTimeout(() => setIsAnimating(false), 900)
  }, [totalPages, isAnimating])

  // Transform offset for the track
  const trackOffset = page * cardsPerPage * (cardWidth + gap)

  if (masters.length === 0) return null

  const showLeftArrow = page > 0
  const showRightArrow = page < totalPages - 1
  const showArrows = isDesktop && totalPages > 1

  return (
    <section className="py-8 sm:py-10">
      <style dangerouslySetInnerHTML={{ __html: CAROUSEL_STYLES }} />

      {/* ── Heading with gold accent + page dots ── */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <h2 className="font-display text-[20px] font-semibold leading-none text-foreground sm:text-[24px]">
            Рекомендуемые
          </h2>
          <div
            className="mb-0.5 h-[2px] w-12 rounded-full opacity-40 sm:w-20"
            style={{ background: 'var(--gradient-brand)' }}
          />
        </div>

        {/* Page dots */}
        {totalPages > 1 && (
          <div className="flex items-center gap-1.5">
            {Array.from({ length: totalPages }, (_, i) => (
              <button
                key={i}
                onClick={() => { setPage(i); setIsAnimating(true); setTimeout(() => setIsAnimating(false), 900) }}
                className={cn(
                  'rounded-full transition-all duration-300',
                  i === page
                    ? 'h-2 w-5 bg-primary'
                    : 'h-2 w-2 bg-border-interactive hover:bg-primary/40',
                )}
                aria-label={`Страница ${i + 1}`}
              />
            ))}
          </div>
        )}
      </div>

      {/* ── Vitrine carousel ── */}
      <div ref={containerRef} className="relative mt-5 overflow-x-clip overflow-y-visible">
        <div
          ref={trackRef}
          className="featured-track flex"
          data-animating={isAnimating}
          style={{
            gap: `${gap}px`,
            transform: `translateX(-${trackOffset}px)`,
            transition: 'transform 0.85s cubic-bezier(0.25, 0.1, 0.25, 1)',
          }}
        >
          {masters.map((master, i) => {
            const specialty = master.services.find(s => s.active)?.title
            const gradientIdx = i % VITRINE_GRADIENTS.length

            return (
              <article
                key={master.id}
                role="button"
                tabIndex={0}
                onClick={() => onTapMaster(master.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault()
                    onTapMaster(master.id)
                  }
                }}
                className={cn(
                  'featured-card group relative shrink-0 cursor-pointer rounded-[26px] p-[2px]',
                  'shadow-[0_4px_20px_rgba(var(--raw-gold-rgb),0.08)]',
                  'hover:-translate-y-1 hover:shadow-[0_16px_48px_rgba(var(--raw-gold-rgb),0.15),0_4px_16px_rgba(0,0,0,0.06)]',
                )}
                style={{
                  width: cardWidth,
                  minWidth: cardWidth,
                  background: 'var(--gradient-brand)',
                }}
              >
                <div className="overflow-hidden rounded-3xl bg-white">

                {/* Photo area — 5:3 aspect */}
                <div className="relative aspect-[5/3] overflow-hidden">
                  {master.avatarUrl ? (
                    <img
                      src={master.avatarUrl}
                      alt={master.displayName}
                      className="absolute inset-0 h-full w-full object-cover transition-transform duration-[800ms] ease-out group-hover:scale-[1.06]"
                      loading="lazy"
                    />
                  ) : (
                    <div
                      className="absolute inset-0 flex items-center justify-center transition-transform duration-[800ms] ease-out group-hover:scale-[1.06]"
                      style={{ background: VITRINE_GRADIENTS[gradientIdx] }}
                    >
                      <span className="select-none font-display text-7xl font-bold text-white/12">
                        {initials(master.displayName)}
                      </span>
                    </div>
                  )}

                  {/* Bottom gradient overlay */}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/10 to-transparent" />

                  {/* Glass rating badge */}
                  {master.averageRating != null && master.reviewCount > 0 && (
                    <div className="absolute bottom-3.5 left-3.5 flex items-center gap-1.5 rounded-full border border-white/15 bg-white/18 px-3 py-1.5 backdrop-blur-xl">
                      <svg width="13" height="13" viewBox="0 0 14 14" className="shrink-0 fill-accent">
                        <path d="M7 1.5l1.6 3.3 3.6.5-2.6 2.5.6 3.6L7 9.7l-3.2 1.7.6-3.6-2.6-2.5 3.6-.5L7 1.5z" />
                      </svg>
                      <span className="text-[14px] font-bold leading-none text-white">
                        {master.averageRating.toFixed(1)}
                      </span>
                      <span className="text-[11px] leading-none text-white/60">
                        ({master.reviewCount})
                      </span>
                    </div>
                  )}

                  {/* Name overlay — bottom right */}
                  <div className="absolute bottom-3.5 right-3.5 max-w-[55%] text-right">
                    <h3 className="font-display text-[18px] font-semibold leading-tight text-white drop-shadow-[0_1px_4px_rgba(0,0,0,0.3)]">
                      {master.displayName}
                    </h3>
                  </div>
                </div>

                {/* Placard */}
                <div
                  className="flex items-center justify-between gap-2 px-[18px] pb-4 pt-3.5"
                  style={{ boxShadow: 'inset 0 8px 20px -12px rgba(var(--raw-gold-rgb), 0.08)' }}
                >
                  <div className="flex items-center gap-2 text-[13px]">
                    {specialty && (
                      <span className="font-semibold text-primary">{specialty}</span>
                    )}
                    {specialty && master.city && (
                      <span className="text-[10px] text-border-interactive">●</span>
                    )}
                    <span className="text-text-muted">{master.city}</span>
                  </div>

                  {master.nextSlotAt && (
                    <span className="rounded-full bg-state-success/[0.06] px-2 py-0.5 text-[11px] font-semibold text-state-success">
                      Сегодня
                    </span>
                  )}
                </div>
                </div>{/* close bg-white inner */}
              </article>
            )
          })}

        </div>

        {/* ── Overlay arrows ON cards ── */}
        {showArrows && showRightArrow && (
          <button
            onClick={(e) => { e.stopPropagation(); goToPage('right') }}
            className={cn(
              'featured-arrow absolute right-4 top-1/2 z-10 -translate-y-1/2',
              'flex h-12 w-12 items-center justify-center rounded-full',
              'border border-white/40 bg-white/85 backdrop-blur-xl',
              'text-text-deep',
              'shadow-[0_4px_20px_rgba(0,0,0,0.12),0_0_0_1px_rgba(var(--raw-violet-rgb),0.04)]',
            )}
            aria-label="Следующие"
          >
            <ChevronRight size={20} strokeWidth={2.5} />
          </button>
        )}

        {showArrows && showLeftArrow && (
          <button
            onClick={(e) => { e.stopPropagation(); goToPage('left') }}
            className={cn(
              'featured-arrow absolute left-4 top-1/2 z-10 -translate-y-1/2',
              'flex h-12 w-12 items-center justify-center rounded-full',
              'border border-white/40 bg-white/85 backdrop-blur-xl',
              'text-text-deep',
              'shadow-[0_4px_20px_rgba(0,0,0,0.12),0_0_0_1px_rgba(var(--raw-violet-rgb),0.04)]',
            )}
            aria-label="Предыдущие"
          >
            <ChevronLeft size={20} strokeWidth={2.5} />
          </button>
        )}
      </div>
    </section>
  )
}
