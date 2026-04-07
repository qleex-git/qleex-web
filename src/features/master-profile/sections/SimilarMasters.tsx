'use client'

import { useMastersList } from '@/hooks/useMasters'
import { MasterCard } from '@/components/shared/MasterCard'

/* ── Types ────────────────────────────────────────────────────────── */

interface SimilarMastersProps {
  readonly currentMasterId: string
  readonly city: string
}

/* ── Section ──────────────────────────────────────────────────────── */

export function SimilarMasters({ currentMasterId, city }: SimilarMastersProps) {
  const { data: masters } = useMastersList({ city, sort: 'RATING' })

  const similar = (masters ?? [])
    .filter(m => m.id !== currentMasterId)
    .slice(0, 4)

  if (similar.length === 0) return null

  return (
    <section className="overflow-hidden pb-16 pt-8 sm:pb-20">
      {/* Header */}
      <div className="mx-auto flex max-w-4xl items-center gap-4 px-5 sm:px-8 lg:px-0">
        <h2 className="shrink-0 font-display text-[20px] font-semibold text-foreground sm:text-[22px]">
          Похожие мастера
        </h2>
        <div
          className="h-[2px] flex-1 rounded-full opacity-30"
          style={{ background: 'linear-gradient(90deg, var(--raw-violet), var(--raw-gold))' }}
        />
      </div>

      {/* 4 cards grid — same shape as catalog, slightly smaller scale */}
      <div className="mt-5 px-5 sm:px-8" style={{ transform: 'scale(0.93)', transformOrigin: 'top center' }}>
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {similar.map((m, i) => (
            <MasterCard key={m.id} master={m} index={i} compact />
          ))}
        </div>
      </div>
    </section>
  )
}
