'use client'

import { useState, useCallback, useEffect, useRef } from 'react'
import useEmblaCarousel from 'embla-carousel-react'
import Image from 'next/image'
import { ChevronLeft, ChevronRight, X } from 'lucide-react'
import { ResponsiveSheet } from '@/components/shared/ResponsiveSheet'
import { useMotion } from '@/components/shared/MotionProvider'
import { useConnection } from '@/hooks/useConnection'
import { track } from '@/lib/analytics'
import { cn } from '@/lib/utils'
import type { PortfolioPhoto } from '@/types/api'

interface PortfolioCarouselProps {
  photos: PortfolioPhoto[]
  masterName?: string
  masterId?: string
  /** Shoppable — tapped a photo's "Записаться" chip; preselect that service. */
  onBookService?: (serviceId: string) => void
}

export function PortfolioCarousel({ photos, masterName, masterId, onBookService }: PortfolioCarouselProps) {
  const { reduced } = useMotion()
  const { slow: slowConnection, saveData } = useConnection()
  const [currentIndex, setCurrentIndex] = useState(0)
  const [fullscreenOpen, setFullscreenOpen] = useState(false)
  const fullscreenTriggerRef = useRef<HTMLButtonElement>(null)

  const quality = slowConnection ? 50 : 75

  const [emblaRef, emblaApi] = useEmblaCarousel({
    loop: false,
    align: 'center',
    containScroll: 'trimSnaps',
    duration: reduced ? 0 : undefined,
  })

  const onSelect = useCallback(() => {
    if (!emblaApi) return
    const idx = emblaApi.selectedScrollSnap()
    setCurrentIndex(idx)
    if (masterId) {
      track('carousel_slide_changed', { masterId, slideIndex: idx, total: photos.length })
    }
  }, [emblaApi, masterId, photos.length])

  useEffect(() => {
    if (!emblaApi) return
    emblaApi.on('select', onSelect)
    return () => { emblaApi.off('select', onSelect) }
  }, [emblaApi, onSelect])

  // Prefetch adjacent slides
  useEffect(() => {
    if (slowConnection) return
    const prefetch = (url: string) => {
      if (url.startsWith('http') || url.startsWith('/')) {
        const img = new window.Image()
        img.src = url
      }
    }
    // Wave 11a — truthy guard proves the lookup is in-bounds.
    if (photos[currentIndex + 1]) prefetch(photos[currentIndex + 1]!.url)
    if (!saveData && photos[currentIndex - 1]) prefetch(photos[currentIndex - 1]!.url)
  }, [currentIndex, photos, slowConnection, saveData])

  const scrollPrev = useCallback(() => emblaApi?.scrollPrev(), [emblaApi])
  const scrollNext = useCallback(() => emblaApi?.scrollNext(), [emblaApi])

  const handleKeyDown = useCallback((e: React.KeyboardEvent) => {
    if (e.key === 'ArrowLeft') { e.preventDefault(); scrollPrev() }
    if (e.key === 'ArrowRight') { e.preventDefault(); scrollNext() }
  }, [scrollPrev, scrollNext])

  if (photos.length === 0) return null

  // Single photo — no carousel
  if (photos.length === 1) {
    return (
      <div className="pb-4">
        <div className="relative">
          <button
            ref={fullscreenTriggerRef}
            className="w-full aspect-[4/3] rounded-xl overflow-hidden bg-surface-tinted"
            onClick={() => {
              setFullscreenOpen(true)
              if (masterId) track('carousel_fullscreen_opened', { masterId, slideIndex: 0 })
            }}
          >
            <Image
              // Wave 11a — `photos.length === 1` guard above proves [0] exists.
              src={photos[0]!.url}
              alt={masterName ? `Портфолио ${masterName}` : 'Фото портфолио'}
              width={600}
              height={450}
              sizes="(max-width: 640px) 100vw, 50vw"
              quality={quality}
              className="w-full h-full object-cover"
            />
          </button>
          <BookServiceChip photo={photos[0]!} onBookService={onBookService} />
        </div>
        <FullscreenViewer
          photos={photos}
          startIndex={0}
          open={fullscreenOpen}
          onOpenChange={setFullscreenOpen}
          masterName={masterName}
          triggerRef={fullscreenTriggerRef}
          reduced={reduced}
          quality={quality}
        />
      </div>
    )
  }

  return (
    <div className="pb-4">
      {/* eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions */}
      <div
        role="region"
        aria-roledescription="carousel"
        aria-label={masterName ? `Портфолио ${masterName}` : 'Портфолио'}
        // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
        tabIndex={0}
        onKeyDown={handleKeyDown}
        className="relative outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-xl"
      >
        {/* Embla viewport */}
        <div ref={emblaRef} className="overflow-hidden rounded-xl">
          <div className="flex">
            {photos.map((photo, i) => (
              <div
                key={photo.id}
                role="group"
                aria-roledescription="slide"
                aria-label={`Фото ${i + 1} из ${photos.length}`}
                className="relative flex-[0_0_100%] min-w-0"
              >
                <button
                  ref={i === currentIndex ? fullscreenTriggerRef : undefined}
                  className="w-full aspect-[4/3] bg-surface-tinted"
                  onClick={() => {
                    setFullscreenOpen(true)
                    if (masterId) track('carousel_fullscreen_opened', { masterId, slideIndex: i })
                  }}
                >
                  <Image
                    src={photo.url}
                    alt=""
                    width={600}
                    height={450}
                    sizes="(max-width: 640px) 100vw, 50vw"
                    quality={quality}
                    className="w-full h-full object-cover"
                  />
                </button>
                <BookServiceChip photo={photo} onBookService={onBookService} />
              </div>
            ))}
          </div>
        </div>

        {/* Nav arrows (desktop) */}
        <button
          onClick={scrollPrev}
          aria-label="Предыдущее фото"
          className="absolute left-2 top-1/2 -translate-y-1/2 hidden md:flex h-9 w-9 items-center justify-center rounded-full bg-surface-base/80 shadow-sm backdrop-blur hover:bg-surface-base transition-colors"
        >
          <ChevronLeft size={18} />
        </button>
        <button
          onClick={scrollNext}
          aria-label="Следующее фото"
          className="absolute right-2 top-1/2 -translate-y-1/2 hidden md:flex h-9 w-9 items-center justify-center rounded-full bg-surface-base/80 shadow-sm backdrop-blur hover:bg-surface-base transition-colors"
        >
          <ChevronRight size={18} />
        </button>
      </div>

      {/* Dots */}
      <div className="flex justify-center gap-1.5 mt-3" role="tablist">
        {photos.map((photo, i) => (
          <button
            key={photo.id}
            role="tab"
            aria-selected={i === currentIndex}
            aria-label={`Перейти к фото ${i + 1}`}
            onClick={() => emblaApi?.scrollTo(i)}
            className={cn(
              'h-1.5 rounded-full transition-all',
              i === currentIndex ? 'w-4 bg-primary' : 'w-1.5 bg-surface-tinted-foreground/30',
            )}
          />
        ))}
      </div>

      {/* Counter */}
      <p aria-live="polite" className="sr-only">
        Фото {currentIndex + 1} из {photos.length}
      </p>

      <FullscreenViewer
        photos={photos}
        startIndex={currentIndex}
        open={fullscreenOpen}
        onOpenChange={setFullscreenOpen}
        masterName={masterName}
        triggerRef={fullscreenTriggerRef}
        reduced={reduced}
        quality={quality}
      />
    </div>
  )
}

/**
 * "Записаться: {услуга}" chip overlaid on a portfolio photo that the master has
 * linked to a service. Tapping preselects that service in the booking flow.
 * Rendered as a sibling (not child) of the fullscreen-open <button> to keep
 * valid HTML — stopPropagation prevents also opening the fullscreen viewer.
 */
function BookServiceChip({ photo, onBookService }: { photo: PortfolioPhoto; onBookService?: (serviceId: string) => void }) {
  if (!onBookService || !photo.serviceId || !photo.serviceTitle) return null
  const serviceId = photo.serviceId
  return (
    <button
      type="button"
      onClick={(e) => { e.stopPropagation(); onBookService(serviceId) }}
      className="absolute bottom-2 left-2 z-10 inline-flex max-w-[85%] items-center truncate rounded-full bg-primary px-3 py-1.5 text-[12px] font-medium text-white shadow-sm transition-colors hover:bg-primary/90 focus:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
    >
      Записаться: {photo.serviceTitle}
    </button>
  )
}

function FullscreenViewer({
  photos,
  startIndex,
  open,
  onOpenChange,
  masterName,
  triggerRef,
  reduced,
  quality,
}: {
  photos: PortfolioPhoto[]
  startIndex: number
  open: boolean
  onOpenChange: (v: boolean) => void
  masterName?: string
  triggerRef: React.RefObject<HTMLButtonElement | null>
  reduced: boolean
  quality: number
}) {
  const [fsRef, fsApi] = useEmblaCarousel({
    loop: false,
    startIndex,
    duration: reduced ? 0 : undefined,
  })

  // Sync startIndex when opening
  useEffect(() => {
    if (open && fsApi) fsApi.scrollTo(startIndex, true)
  }, [open, startIndex, fsApi])

  return (
    <ResponsiveSheet
      open={open}
      onOpenChange={onOpenChange}
      title="Портфолио"
      context="portfolio_fullscreen"
      triggerRef={triggerRef}
    >
      <div data-testid="portfolio-fullscreen" className="relative">
        <button
          onClick={() => onOpenChange(false)}
          aria-label="Закрыть галерею"
          className="absolute right-2 top-2 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-surface-base/80 shadow-sm backdrop-blur"
        >
          <X size={18} />
        </button>
        <div ref={fsRef} className="overflow-hidden">
          <div className="flex">
            {photos.map((photo, i) => (
              <div key={photo.id} className="flex-[0_0_100%] min-w-0">
                <div className="max-h-[90svh] flex items-center justify-center">
                  <Image
                    src={photo.url}
                    alt={masterName ? `${masterName} — фото ${i + 1}` : `Фото ${i + 1}`}
                    width={1200}
                    height={900}
                    sizes="100vw"
                    quality={quality}
                    className="w-full h-auto object-contain"
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </ResponsiveSheet>
  )
}
