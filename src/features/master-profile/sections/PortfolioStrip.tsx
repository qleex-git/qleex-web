'use client'

// F101: migrated to `next/image` (prod hosts in next.config.ts remotePatterns).

import { useState, useCallback, useRef, useEffect } from 'react'
import Image from 'next/image'
import useEmblaCarousel from 'embla-carousel-react'
import { ChevronLeft, ChevronRight, Camera } from 'lucide-react'
import { ResponsiveSheet } from '@/components/shared/ResponsiveSheet'
import { track } from '@/lib/analytics'

import type { PortfolioPhoto } from '@/types/api'

interface PortfolioStripProps {
  readonly photos: PortfolioPhoto[]
  readonly masterName?: string
  readonly masterId?: string
}

export function PortfolioStrip({ photos, masterName, masterId }: PortfolioStripProps) {
  const [fullscreenOpen, setFullscreenOpen] = useState(false)
  const [fullscreenIndex, setFullscreenIndex] = useState(0)
  const triggerRef = useRef<HTMLButtonElement>(null)

  const [emblaRef] = useEmblaCarousel({
    loop: false,
    align: 'start',
    containScroll: 'trimSnaps',
    dragFree: true,
  })

  const [fsRef, fsApi] = useEmblaCarousel({ loop: true, align: 'center' })

  const openFullscreen = useCallback((idx: number) => {
    setFullscreenIndex(idx)
    setFullscreenOpen(true)
    if (masterId) track('portfolio_photo_opened', { masterId, index: idx })
  }, [masterId])

  const scrollPrev = useCallback(() => fsApi?.scrollPrev(), [fsApi])
  const scrollNext = useCallback(() => fsApi?.scrollNext(), [fsApi])

  // Jump the fullscreen carousel to the tapped thumbnail. Without this the
  // viewer always opened on slide 0 regardless of which photo was tapped.
  useEffect(() => {
    if (fullscreenOpen && fsApi) fsApi.scrollTo(fullscreenIndex, true)
  }, [fullscreenOpen, fsApi, fullscreenIndex])

  if (photos.length === 0) return null

  return (
    <>
      <div className="relative">
        {/* Label */}
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Camera size={15} className="text-primary" />
            <span className="text-[13px] font-semibold text-foreground">Примеры работ</span>
          </div>
          <span className="text-[12px] text-text-muted">{photos.length} фото</span>
        </div>

        {/* Horizontal scroll strip */}
        <div ref={emblaRef} className="overflow-hidden -mx-5 px-5 sm:-mx-8 sm:px-8 lg:-mx-6 lg:px-6">
          <div className="flex gap-2.5">
            {photos.map((photo, i) => (
              <button
                key={photo.id}
                ref={i === 0 ? triggerRef : undefined}
                onClick={() => openFullscreen(i)}
                className="relative shrink-0 overflow-hidden rounded-xl transition-transform active:scale-[0.97]"
                style={{ width: photos.length === 1 ? '100%' : photos.length === 2 ? '70%' : '44%' }}
              >
                <div className="relative aspect-[3/4]">
                  <Image
                    src={photo.url}
                    alt={masterName ? `Работа ${masterName} ${i + 1}` : `Фото ${i + 1}`}
                    fill
                    sizes="(min-width: 1024px) 33vw, 50vw"
                    priority={i < 4}
                    className="object-cover"
                  />
                </div>
                {/* View count overlay on last visible */}
                {i === Math.min(3, photos.length - 1) && photos.length > 4 && (
                  <div className="absolute inset-0 flex items-center justify-center bg-black/40 text-white">
                    <span className="text-lg font-bold">+{photos.length - 4}</span>
                  </div>
                )}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Fullscreen viewer */}
      <ResponsiveSheet
        open={fullscreenOpen}
        onOpenChange={setFullscreenOpen}
        title="Портфолио"
        context="portfolio"
        triggerRef={triggerRef}
      >
        <div className="relative">
          <div ref={fsRef} className="overflow-hidden">
            <div className="flex">
              {photos.map((photo, i) => (
                <div key={photo.id} className="min-w-0 flex-[0_0_100%]">
                  {/* Fullscreen lightbox: explicit width/height keeps the
                      Image Optimizer happy without `fill` (no positioned parent). */}
                  <Image
                    src={photo.url}
                    alt={masterName ? `Работа ${masterName} ${i + 1}` : `Фото ${i + 1}`}
                    width={1200}
                    height={1600}
                    sizes="100vw"
                    className="mx-auto max-h-[70svh] w-full object-contain"
                  />
                </div>
              ))}
            </div>
          </div>
          {photos.length > 1 && (
            <div className="mt-4 flex items-center justify-center gap-4">
              <button onClick={scrollPrev} className="flex h-10 w-10 items-center justify-center rounded-full border border-border-interactive text-text-secondary hover:bg-surface-tinted">
                <ChevronLeft size={18} />
              </button>
              <button onClick={scrollNext} className="flex h-10 w-10 items-center justify-center rounded-full border border-border-interactive text-text-secondary hover:bg-surface-tinted">
                <ChevronRight size={18} />
              </button>
            </div>
          )}
        </div>
      </ResponsiveSheet>
    </>
  )
}
