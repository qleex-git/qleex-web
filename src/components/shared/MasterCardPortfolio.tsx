'use client'

// Swipeable portfolio carousel for a catalog card's image zone. One photo per
// view, swipe / drag to the next (like Booksy / Fresha cards). Lives inside the
// card, which navigates to the profile on tap — so a drag must NOT also fire the
// card's click. We guard that at the DOM level (pointer-move threshold) rather
// than reaching into embla internals.

import { useCallback, useEffect, useRef, useState } from 'react'
import Image from 'next/image'
import useEmblaCarousel from 'embla-carousel-react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { cn } from '@/lib/utils'

interface MasterCardPortfolioProps {
  readonly photos: string[]
  readonly alt: string
}

export function MasterCardPortfolio({ photos, alt }: MasterCardPortfolioProps) {
  const [emblaRef, emblaApi] = useEmblaCarousel({ loop: false, align: 'start', containScroll: 'trimSnaps' })
  const [selected, setSelected] = useState(0)
  const downRef = useRef<{ x: number; y: number } | null>(null)

  const onSelect = useCallback(() => {
    if (emblaApi) setSelected(emblaApi.selectedScrollSnap())
  }, [emblaApi])

  useEffect(() => {
    if (!emblaApi) return
    // No synchronous setState here — initial `selected` (0) already matches
    // embla's starting snap. Updates come from the carousel's own events.
    emblaApi.on('select', onSelect).on('reInit', onSelect)
    return () => {
      emblaApi.off('select', onSelect).off('reInit', onSelect)
    }
  }, [emblaApi, onSelect])

  const scrollTo = useCallback(
    (e: React.MouseEvent, idx: number) => {
      e.stopPropagation()
      e.preventDefault()
      emblaApi?.scrollTo(idx)
    },
    [emblaApi],
  )

  const scrollPrev = useCallback(
    (e: React.MouseEvent) => {
      e.stopPropagation()
      e.preventDefault()
      emblaApi?.scrollPrev()
    },
    [emblaApi],
  )

  const scrollNext = useCallback(
    (e: React.MouseEvent) => {
      e.stopPropagation()
      e.preventDefault()
      emblaApi?.scrollNext()
    },
    [emblaApi],
  )

  // Drag-guard: if the pointer moved more than a few px between down and the
  // resulting click, it was a swipe — swallow the click so the parent card
  // doesn't navigate. A real tap (tiny movement) falls through to the card.
  // Coords are re-stamped on every pointerdown, so they can't go stale across
  // gestures; pointercancel (e.g. iOS scroll-steal) clears them for safety.
  const onPointerDown = (e: React.PointerEvent) => {
    downRef.current = { x: e.clientX, y: e.clientY }
  }
  const onPointerCancel = () => {
    downRef.current = null
  }
  const onClickCapture = (e: React.MouseEvent) => {
    // Keyboard / assistive activation synthesises a click with detail 0 and no
    // coordinates — never treat it as a drag (it must reach the card).
    if (e.detail === 0) return
    // The dots / arrows are real <button>s that stop their own propagation;
    // let their clicks through untouched.
    if ((e.target as Element).closest('button')) return
    const d = downRef.current
    if (d && (Math.abs(e.clientX - d.x) > 8 || Math.abs(e.clientY - d.y) > 8)) {
      e.stopPropagation()
      e.preventDefault()
    }
  }

  const multiple = photos.length > 1

  return (
    <div
      className="group/carousel relative h-full w-full"
      onPointerDownCapture={onPointerDown}
      onPointerCancelCapture={onPointerCancel}
      onClickCapture={onClickCapture}
    >
      <div ref={emblaRef} className="h-full w-full overflow-hidden">
        <div className="flex h-full">
          {photos.map((url, i) => (
            <div key={`${url}-${i}`} className="relative h-full min-w-0 flex-[0_0_100%]">
              <Image
                src={url}
                alt={`${alt} — фото ${i + 1}`}
                fill
                sizes="(min-width: 1024px) 50vw, 100vw"
                className="object-cover"
              />
            </div>
          ))}
        </div>
      </div>

      {multiple && (
        <>
          {/* Arrows — desktop hover affordance; swipe is primary on touch. */}
          <button
            type="button"
            aria-label="Предыдущее фото"
            onClick={scrollPrev}
            className="absolute left-2 top-1/2 hidden -translate-y-1/2 items-center justify-center rounded-full bg-black/35 p-1.5 text-white opacity-0 backdrop-blur-sm transition-opacity group-hover/carousel:opacity-100 lg:flex disabled:opacity-0"
            disabled={selected === 0}
          >
            <ChevronLeft size={18} />
          </button>
          <button
            type="button"
            aria-label="Следующее фото"
            onClick={scrollNext}
            className="absolute right-2 top-1/2 hidden -translate-y-1/2 items-center justify-center rounded-full bg-black/35 p-1.5 text-white opacity-0 backdrop-blur-sm transition-opacity group-hover/carousel:opacity-100 lg:flex disabled:opacity-0"
            disabled={selected === photos.length - 1}
          >
            <ChevronRight size={18} />
          </button>

          {/* Dots */}
          <div className="pointer-events-none absolute inset-x-0 bottom-2 flex items-center justify-center gap-1.5">
            {photos.map((_, i) => (
              <button
                key={i}
                type="button"
                aria-label={`Перейти к фото ${i + 1}`}
                onClick={(e) => scrollTo(e, i)}
                className={cn(
                  'pointer-events-auto h-1.5 rounded-full bg-white transition-all',
                  i === selected ? 'w-4 opacity-95' : 'w-1.5 opacity-60',
                )}
              />
            ))}
          </div>
        </>
      )}
    </div>
  )
}
