'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Megaphone, X } from 'lucide-react'
import { getPromoSlot } from '@/lib/promo-slot'
import { track } from '@/lib/analytics'

/**
 * Renders the marketing-controlled promo card (see getPromoSlot). Dismissable per-campaign — the
 * dismissal is keyed by the campaign id, so a new message re-appears. Renders nothing when the slot
 * is disabled or already dismissed.
 */
export function PromoSlotCard() {
  const promo = getPromoSlot()
  const [dismissed, setDismissed] = useState(true)
  const storageKey = promo ? `qleex_promo_dismissed_${promo.id}` : null

  useEffect(() => {
    if (!storageKey) return
    let hidden = false
    try {
      hidden = localStorage.getItem(storageKey) === '1'
    } catch {
      hidden = false
    }
    // eslint-disable-next-line react-hooks/set-state-in-effect -- client-only localStorage read on mount
    setDismissed(hidden)
    if (!hidden && promo) track('promo_slot_shown', { id: promo.id })
  }, [storageKey, promo])

  if (!promo || dismissed) return null

  const dismiss = () => {
    setDismissed(true)
    try {
      if (storageKey) localStorage.setItem(storageKey, '1')
    } catch {
      /* non-fatal */
    }
    track('promo_slot_dismissed', { id: promo.id })
  }

  return (
    <div className="relative rounded-2xl border border-accent/30 bg-accent/5 p-4">
      <button
        type="button"
        onClick={dismiss}
        aria-label="Скрыть"
        className="absolute right-2.5 top-2.5 rounded-lg p-1 text-muted-foreground transition-colors hover:bg-white hover:text-foreground"
      >
        <X size={15} />
      </button>
      <div className="flex items-start gap-3 pr-6">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent/15 text-accent">
          <Megaphone size={18} />
        </div>
        <div>
          <p className="text-[14px] font-semibold text-foreground">{promo.title}</p>
          <p className="mt-0.5 text-[12px] text-muted-foreground">{promo.body}</p>
          {promo.cta && promo.href && (
            <Link
              href={promo.href}
              onClick={() => track('promo_slot_clicked', { id: promo.id })}
              className="mt-2 inline-flex items-center gap-1.5 rounded-xl bg-accent px-3 py-1.5 text-[12px] font-semibold text-white transition-opacity hover:opacity-90"
            >
              {promo.cta}
            </Link>
          )}
        </div>
      </div>
    </div>
  )
}
