'use client'

import { useState } from 'react'
import Image from 'next/image'
import { ResponsiveSheet } from '@/components/shared/ResponsiveSheet'
import type { Review } from '@/types/api'

type ReviewPhoto = Review['photos'][number]

/** Thumbnail strip of review photos with a tap-to-enlarge lightbox. */
export function ReviewPhotoStrip({ photos }: { photos: ReviewPhoto[] }) {
  const [openIndex, setOpenIndex] = useState<number | null>(null)
  if (!photos || photos.length === 0) return null
  const sorted = [...photos].sort((a, b) => a.sortOrder - b.sortOrder)
  const active = openIndex !== null ? sorted[openIndex] : null

  return (
    <>
      <div className="flex flex-wrap gap-2" data-testid="review-photos">
        {sorted.map((p, i) => (
          <button
            key={p.id}
            type="button"
            onClick={() => setOpenIndex(i)}
            aria-label={`Открыть фото ${i + 1} из ${sorted.length}`}
            className="relative h-16 w-16 overflow-hidden rounded-lg bg-surface-tinted focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
          >
            <Image src={p.photoUrl} alt="" fill sizes="64px" className="object-cover" />
          </button>
        ))}
      </div>
      <ResponsiveSheet
        open={openIndex !== null}
        onOpenChange={(v) => { if (!v) setOpenIndex(null) }}
        title="Фото из отзыва"
        context="review_photo"
      >
        {active && (
          <div className="relative flex max-h-[80svh] items-center justify-center">
            <Image
              src={active.photoUrl}
              alt="Фото из отзыва"
              width={1200}
              height={1200}
              sizes="100vw"
              className="h-auto w-full rounded-lg object-contain"
            />
          </div>
        )}
      </ResponsiveSheet>
    </>
  )
}
