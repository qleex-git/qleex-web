'use client'

import React, { useCallback, useEffect, useState } from 'react'
import useEmblaCarousel from 'embla-carousel-react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { cn } from '@/lib/utils'

interface MobileCarouselProps {
  children: React.ReactNode[]
  className?: string
  showArrows?: boolean
  showDots?: boolean
  peekAmount?: string
  ariaLabel?: string
}

/**
 * Horizontal snap-carousel for mobile (< md).
 * On desktop (≥ md), renders children in a grid.
 * Fresha-style: one card visible + edge of next card peeking.
 */
export function MobileCarousel({
  children,
  className,
  showArrows = true,
  showDots = true,
  peekAmount = '40px',
  ariaLabel = 'Карусель',
}: MobileCarouselProps) {
  const [emblaRef, emblaApi] = useEmblaCarousel({
    loop: false,
    align: 'start',
    containScroll: 'trimSnaps',
    slidesToScroll: 1,
  })

  const [canPrev, setCanPrev] = useState(false)
  const [canNext, setCanNext] = useState(false)
  const [selectedIndex, setSelectedIndex] = useState(0)

  const onSelect = useCallback(() => {
    if (!emblaApi) return
    setCanPrev(emblaApi.canScrollPrev())
    setCanNext(emblaApi.canScrollNext())
    setSelectedIndex(emblaApi.selectedScrollSnap())
  }, [emblaApi])

  useEffect(() => {
    if (!emblaApi) return
    emblaApi.on('select', onSelect)
    emblaApi.on('reInit', onSelect)
    // Prime nav state on mount from embla's current snapshot — can't defer via
    // event loop without a flash of wrong chevron state on first paint.
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial nav-state prime from carousel API
    onSelect()
    return () => {
      emblaApi.off('select', onSelect)
      emblaApi.off('reInit', onSelect)
    }
  }, [emblaApi, onSelect])

  // Guard after hooks (callers also guard, but defensive)
  if (children.length === 0) return null

  return (
    <>
      {/* Mobile: horizontal carousel */}
      <div className={cn('md:hidden relative', className)}>
        <div
          ref={emblaRef}
          className="overflow-hidden"
          role="region"
          aria-label={ariaLabel}
          aria-roledescription="carousel"
        >
          <div className="flex gap-3" style={{ paddingRight: peekAmount }}>
            {children.map((child, i) => {
              const childKey = React.isValidElement(child) ? child.key : i
              return (
                <div
                  key={childKey}
                  className="min-w-0 shrink-0"
                  style={{ flexBasis: `calc(100% - ${peekAmount} - 0.75rem)` }}
                  role="group"
                  aria-roledescription="slide"
                  aria-label={`${i + 1} из ${children.length}`}
                >
                  {child}
                </div>
              )
            })}
          </div>
        </div>

        {/* Arrows */}
        {showArrows && children.length > 1 && (
          <>
            {canPrev && (
              <button
                onClick={() => emblaApi?.scrollPrev()}
                className="absolute -left-2 top-1/2 z-10 -translate-y-1/2 flex h-10 w-10 items-center justify-center rounded-full border border-border-rest bg-white shadow-md"
                aria-label="Предыдущий"
              >
                <ChevronLeft size={14} />
              </button>
            )}
            {canNext && (
              <button
                onClick={() => emblaApi?.scrollNext()}
                className="absolute -right-2 top-1/2 z-10 -translate-y-1/2 flex h-10 w-10 items-center justify-center rounded-full border border-border-rest bg-white shadow-md"
                aria-label="Следующий"
              >
                <ChevronRight size={14} />
              </button>
            )}
          </>
        )}

        {/* Dots */}
        {showDots && children.length > 1 && (
          <div className="mt-3 flex justify-center gap-1.5" role="tablist" aria-label="Навигация слайдов">
            {children.map((_, i) => (
              <button
                key={i}
                onClick={() => emblaApi?.scrollTo(i)}
                role="tab"
                aria-selected={i === selectedIndex}
                aria-label={`Слайд ${i + 1}`}
                className={cn(
                  'h-1.5 rounded-full transition-all',
                  i === selectedIndex ? 'w-4 bg-primary' : 'w-1.5 bg-border-rest',
                )}
              />
            ))}
          </div>
        )}
      </div>

      {/* Desktop: grid (hidden on mobile) */}
      <div className="hidden md:grid md:grid-cols-2 lg:grid-cols-3 gap-6">
        {children}
      </div>
    </>
  )
}
