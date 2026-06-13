'use client'

import { Link2 } from 'lucide-react'

/**
 * "N записей с вашей ссылки" — closes the share→booking attribution loop. Bookings made via a link
 * the master personally shared carry source=SHARED (see ShareProfileCard's ?source=shared); the
 * backend counts them into MasterStats.sharedBookings. Showing the payoff is what makes a master
 * share again. Renders nothing until at least one booking has come through the link.
 */
function plural(n: number): string {
  const mod10 = n % 10
  const mod100 = n % 100
  if (mod10 === 1 && mod100 !== 11) return 'запись'
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 10 || mod100 >= 20)) return 'записи'
  return 'записей'
}

export function SharedLinkStatsCard({ sharedBookings }: { sharedBookings?: number }) {
  if (!sharedBookings || sharedBookings <= 0) return null

  return (
    <div className="flex items-center gap-3 rounded-2xl border border-primary/20 bg-primary/5 p-4">
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
        <Link2 size={18} />
      </div>
      <div>
        <p className="text-[15px] font-semibold text-foreground">
          {sharedBookings} {plural(sharedBookings)} с вашей ссылки
        </p>
        <p className="text-[12px] text-muted-foreground">
          Эти клиенты записались по ссылке, которой вы поделились. Делитесь чаще — записей будет больше.
        </p>
      </div>
    </div>
  )
}
