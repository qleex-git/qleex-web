'use client'

import { Zap, Flame, Trophy } from 'lucide-react'

/**
 * Behavioral badges on the Продвижение hub — earned-by-activity signals (distinct from the
 * verification/hygiene badges on the public profile). Values come from MasterStats.behavioralBadges,
 * computed backend-side (MasterBadgeService.buildBehavioralBadges). Master-facing + motivating:
 * seeing "Топ недели" light up is a dopamine nudge to keep the momentum.
 */
const BADGE_META: Record<string, { icon: React.ElementType; label: string }> = {
  responds_fast: { icon: Zap, label: 'Быстро отвечает' },
  frequently_booked: { icon: Flame, label: 'Часто бронируют' },
  top_of_week: { icon: Trophy, label: 'Топ недели' },
}

export function MasterBehavioralBadges({ badges }: { badges?: string[] }) {
  const known = (badges ?? [])
    .map((key) => ({ key, meta: BADGE_META[key] }))
    .filter((b): b is { key: string; meta: { icon: React.ElementType; label: string } } => Boolean(b.meta))
  if (known.length === 0) return null

  return (
    <div className="flex flex-wrap gap-2">
      {known.map(({ key, meta: { icon: Icon, label } }) => (
        <span
          key={key}
          className="inline-flex items-center gap-1.5 rounded-full border border-primary/20 bg-primary/5 px-3 py-1.5 text-[12px] font-medium text-primary"
        >
          <Icon size={13} /> {label}
        </span>
      ))}
    </div>
  )
}
